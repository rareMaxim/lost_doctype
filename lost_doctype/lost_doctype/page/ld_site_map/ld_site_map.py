# Copyright (c) 2026, Maxim S and contributors
# For license information, please see license.txt

import frappe


@frappe.whitelist()
def get_site_structure() -> dict:
	"""
	Collects site structure:
	- installed apps and their Desktop Icons
	- all DocTypes per module per app
	- for each DocType: is it accessible via UI, and through which Workspaces
	"""
	# --- Collect where each DocType is accessible ---
	# {dt_name: [path_string, ...]}
	dt_paths: dict[str, list[str]] = {}

	# Standard Frappe: Workspace Link (left sidebar navigation items)
	try:
		links = frappe.get_all(
			"Workspace Link",
			filters={"link_type": "DocType"},
			fields=["link_to", "parent"],
		)
		for lnk in links:
			if lnk.link_to:
				dt_paths.setdefault(lnk.link_to, []).append(f"{frappe._('Workspace')}: {lnk.parent}")
	except Exception:
		pass

	# Standard Frappe: Workspace Shortcut (content area shortcuts)
	try:
		shortcuts = frappe.get_all(
			"Workspace Shortcut",
			filters={"type": "DocType"},
			fields=["link_to", "parent"],
		)
		for sc in shortcuts:
			if sc.link_to:
				path = f"{frappe._('Shortcut')}: {sc.parent}"
				existing = dt_paths.setdefault(sc.link_to, [])
				if path not in existing:
					existing.append(path)
	except Exception:
		pass

	# Custom Workspace Sidebar Items (orange_inventory style)
	try:
		items = frappe.get_all(
			"Workspace Sidebar Item",
			filters={"type": "Link"},
			fields=["link_to", "parent"],
		)
		for item in items:
			if item.link_to:
				path = f"{frappe._('Sidebar')}: {item.parent}"
				existing = dt_paths.setdefault(item.link_to, [])
				if path not in existing:
					existing.append(path)
	except Exception:
		pass

	# --- Desktop Icons ---
	desktop_icons = frappe.get_all(
		"Desktop Icon",
		fields=["name", "app", "module_name", "hidden"],
	)
	di_by_app: dict[str, list[dict]] = {}
	for di in desktop_icons:
		app = di.get("app") or di.get("module_name") or ""
		di_by_app.setdefault(app, []).append(di)

	# --- Build per-app structure ---
	installed_apps: list[str] = frappe.get_installed_apps()

	apps = []
	for app_name in installed_apps:
		# Query Module Def directly — more reliable than frappe.local.module_app
		app_modules = frappe.get_all(
			"Module Def",
			filters={"app_name": app_name},
			pluck="name",
			order_by="name asc",
		)
		app_icons = di_by_app.get(app_name, [])

		modules = []
		for module_name in app_modules:
			doctypes = frappe.get_all(
				"DocType",
				filters={"module": module_name, "istable": 0},
				fields=["name", "issingle", "is_virtual", "custom"],
				order_by="name asc",
			)
			dt_list = [
				{
					"name": dt.name,
					"issingle": bool(dt.issingle),
					"is_virtual": bool(dt.is_virtual),
					"custom": bool(dt.custom),
					"in_workspace": dt.name in dt_paths,
					# list of workspaces/sidebars where this DT is linked
					"paths": dt_paths.get(dt.name, []),
				}
				for dt in doctypes
			]
			if not dt_list:
				continue
			modules.append(
				{
					"name": module_name,
					"doctypes": dt_list,
					"total": len(dt_list),
					"accessible": sum(1 for d in dt_list if d["in_workspace"]),
					"lost": sum(1 for d in dt_list if not d["in_workspace"]),
				}
			)

		total_dt = sum(m["total"] for m in modules)
		accessible_dt = sum(m["accessible"] for m in modules)

		apps.append(
			{
				"name": app_name,
				"has_desktop_icon": bool(app_icons),
				"desktop_icons": [{"name": di["name"], "hidden": bool(di.get("hidden"))} for di in app_icons],
				"modules": modules,
				"total_doctypes": total_dt,
				"accessible_doctypes": accessible_dt,
				"lost_doctypes": total_dt - accessible_dt,
			}
		)

	summary = {
		"total_apps": len(apps),
		"apps_with_desktop_icon": sum(1 for a in apps if a["has_desktop_icon"]),
		"total_doctypes": sum(a["total_doctypes"] for a in apps),
		"accessible_doctypes": sum(a["accessible_doctypes"] for a in apps),
		"lost_doctypes": sum(a["lost_doctypes"] for a in apps),
	}

	return {
		"site": frappe.local.site,
		"generated_at": frappe.utils.now_datetime().isoformat(),
		"summary": summary,
		"apps": apps,
	}
