# Copyright (c) 2026, Maxim S and contributors
# For license information, please see license.txt

import json

import frappe
from frappe.model.document import Document


class LDSiteStructure(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		generated_at: DF.Datetime | None
		site: DF.Data | None
		structure_json: DF.Code | None
	# end: auto-generated types

	@frappe.whitelist()
	def generate_structure(self) -> None:
		result = self._build_structure()
		self.structure_json = json.dumps(result, indent=2, ensure_ascii=False)
		self.generated_at = frappe.utils.now_datetime()
		self.site = frappe.local.site
		self.save()
		frappe.msgprint(frappe._("Structure generated successfully"), alert=True)

	def _build_structure(self) -> dict:
		# --- Desktop Icons ---
		desktop_icons = frappe.get_all(
			"Desktop Icon",
			fields=["name", "module_name", "app", "link", "link_type", "hidden"],
		)
		di_by_app: dict[str, list] = {}
		for di in desktop_icons:
			app = di.get("app") or di.get("module_name") or ""
			di_by_app.setdefault(app, []).append(di)

		# --- DocTypes accessible via UI ---
		workspace_doctypes: set[str] = set()

		# Standard Frappe: Workspace Link (shows in left sidebar per workspace)
		try:
			workspace_links = frappe.get_all(
				"Workspace Link",
				filters={"link_type": "DocType"},
				fields=["link_to"],
			)
			workspace_doctypes.update(wl.link_to for wl in workspace_links if wl.link_to)
		except Exception:
			pass

		# Custom Workspace Sidebar Items (orange_inventory / similar apps)
		try:
			sidebar_items = frappe.get_all(
				"Workspace Sidebar Item",
				filters={"type": "Link"},
				fields=["link_to"],
			)
			workspace_doctypes.update(si.link_to for si in sidebar_items if si.link_to)
		except Exception:
			pass

		# --- Build per-app structure ---
		module_app_map: dict[str, str] = frappe.local.module_app
		installed_apps: list[str] = frappe.get_installed_apps()

		apps = []
		for app_name in installed_apps:
			app_modules = sorted(m for m, a in module_app_map.items() if a == app_name)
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
						"in_workspace": dt.name in workspace_doctypes,
					}
					for dt in doctypes
				]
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
					"desktop_icons": [
						{"name": di["name"], "hidden": bool(di.get("hidden"))} for di in app_icons
					],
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
