// Copyright (c) 2026, Maxim S and contributors
// For license information, please see license.txt

frappe.pages["ld-site-map"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: __("Site Structure Map"),
		single_column: true,
	});

	// ── CSS ────────────────────────────────────────────────────────────────
	if (!document.getElementById("ld-site-map-css")) {
		const style = document.createElement("style");
		style.id = "ld-site-map-css";
		style.textContent = `
.ld-wrap { padding: 16px 20px; }

/* Summary */
.ld-summary {
	display: flex; gap: 12px; margin-bottom: 16px; flex-wrap: wrap;
}
.ld-stat {
	flex: 1; min-width: 130px;
	background: var(--card-bg);
	border: 1px solid var(--border-color);
	border-radius: var(--border-radius-lg);
	padding: 14px 18px; text-align: center;
}
.ld-stat-value {
	font-size: 1.8rem; font-weight: 700; line-height: 1;
	color: var(--text-color);
}
.ld-stat-label {
	font-size: 0.78rem; color: var(--text-muted); margin-top: 4px;
}
.ld-stat.s-danger .ld-stat-value { color: var(--red-500); }
.ld-stat.s-success .ld-stat-value { color: var(--green-500); }
.ld-stat.s-warn .ld-stat-value { color: var(--yellow-500); }

/* Filter bar */
.ld-filters {
	display: flex; align-items: center; gap: 8px;
	margin-bottom: 16px; flex-wrap: wrap;
}
.ld-filter-btn.active {
	background: var(--primary); color: #fff; border-color: var(--primary);
}
.ld-search {
	margin-left: auto;
	border: 1px solid var(--border-color);
	border-radius: var(--border-radius);
	padding: 5px 12px; font-size: 0.85rem;
	width: 230px;
	background: var(--control-bg);
	color: var(--text-color);
	outline: none;
}
.ld-search:focus { border-color: var(--primary); }

/* App card */
.ld-app-card {
	background: var(--card-bg);
	border: 1px solid var(--border-color);
	border-radius: var(--border-radius-lg);
	margin-bottom: 10px; overflow: hidden;
}
.ld-app-header {
	display: flex; align-items: center; gap: 8px;
	padding: 10px 14px; cursor: pointer; user-select: none;
	background: var(--subtle-fg);
	border-bottom: 1px solid var(--border-color);
}
.ld-app-header:hover { background: var(--fg-hover-color); }
.ld-app-toggle {
	font-size: 0.75rem; color: var(--text-muted);
	transition: transform 0.2s; display: inline-block;
}
.ld-app-card.collapsed .ld-app-toggle { transform: rotate(-90deg); }
.ld-app-name { font-weight: 600; font-size: 0.95rem; flex: 1; }
.ld-app-body { padding: 12px 14px; }
.ld-app-card.collapsed .ld-app-body { display: none; }

/* Badges */
.ld-badge {
	font-size: 0.7rem; padding: 2px 7px;
	border-radius: 10px; font-weight: 600; white-space: nowrap;
}
.ld-badge.b-green  { background: var(--green-100); color: var(--green-700); }
.ld-badge.b-red    { background: var(--red-100);   color: var(--red-700);   }
.ld-badge.b-gray   { background: var(--gray-200);  color: var(--gray-700);  }
.ld-badge.b-yellow { background: var(--yellow-100);color: var(--yellow-700);}

/* Module section */
.ld-module { margin-bottom: 10px; }
.ld-module-header {
	font-size: 0.7rem; font-weight: 700; text-transform: uppercase;
	letter-spacing: 0.06em; color: var(--text-muted);
	margin-bottom: 5px; display: flex; align-items: center; gap: 6px;
}
.ld-module-stats { font-weight: 400; opacity: 0.8; }

/* DocType chips */
.ld-doctypes { display: flex; flex-wrap: wrap; gap: 4px; }
.ld-dt {
	font-size: 0.75rem; padding: 3px 9px;
	border-radius: 4px; cursor: pointer;
	border: 1px solid transparent;
	transition: opacity 0.1s;
}
.ld-dt.accessible {
	background: var(--green-50); color: var(--green-700);
	border-color: var(--green-200);
}
.ld-dt.accessible:hover { background: var(--green-100); }
.ld-dt.lost {
	background: var(--red-50); color: var(--red-700);
	border-color: var(--red-200);
}
.ld-dt.lost:hover { background: var(--red-100); }
.ld-dt.is-single { font-style: italic; }
.ld-dt.is-virtual { opacity: 0.6; }

/* Visibility helpers */
.ld-hide { display: none !important; }
	`;
		document.head.appendChild(style);
	}

	// ── HTML skeleton ──────────────────────────────────────────────────────
	$(page.body).html(`
		<div class="ld-wrap">
			<div class="ld-summary"></div>
			<div class="ld-filters">
				<button class="btn btn-sm btn-default ld-filter-btn active" data-filter="all">${__("All")}</button>
				<button class="btn btn-sm btn-default ld-filter-btn" data-filter="lost">${__("Lost only")}</button>
				<button class="btn btn-sm btn-default ld-filter-btn" data-filter="accessible">${__(
					"Accessible only"
				)}</button>
				<input class="ld-search" type="text" placeholder="🔍 ${__("Search DocType...")}">
			</div>
			<div class="ld-apps"></div>
		</div>
	`);

	page.set_primary_action(__("Refresh"), load_data, "refresh");

	// ── State ──────────────────────────────────────────────────────────────
	let current_filter = "all";
	let search_query = "";

	// ── Data loading ───────────────────────────────────────────────────────
	function load_data() {
		$(page.body)
			.find(".ld-apps")
			.html(
				`<div class="text-center text-muted p-5" style="font-size:1rem">
				${__("Loading site structure...")}
			</div>`
			);
		frappe.call({
			method: "lost_doctype.lost_doctype.page.ld_site_map.ld_site_map.get_site_structure",
			callback(r) {
				if (r.message) {
					render_summary(r.message.summary, r.message.site);
					render_apps(r.message.apps);
					apply_filters();
				}
			},
		});
	}

	// ── Render: Summary ────────────────────────────────────────────────────
	function render_summary(s, site) {
		const pct = s.total_doctypes ? Math.round((s.lost_doctypes / s.total_doctypes) * 100) : 0;
		$(page.body).find(".ld-summary").html(`
			<div class="ld-stat">
				<div class="ld-stat-value">${frappe.utils.escape_html(site)}</div>
				<div class="ld-stat-label">${__("Site")}</div>
			</div>
			<div class="ld-stat">
				<div class="ld-stat-value">${s.total_apps}</div>
				<div class="ld-stat-label">${__("Apps")}</div>
			</div>
			<div class="ld-stat s-warn">
				<div class="ld-stat-value">${s.apps_with_desktop_icon}</div>
				<div class="ld-stat-label">${__("With desktop icon")}</div>
			</div>
			<div class="ld-stat">
				<div class="ld-stat-value">${s.total_doctypes}</div>
				<div class="ld-stat-label">${__("Total DocTypes")}</div>
			</div>
			<div class="ld-stat s-success">
				<div class="ld-stat-value">${s.accessible_doctypes}</div>
				<div class="ld-stat-label">${__("Accessible via UI")}</div>
			</div>
			<div class="ld-stat s-danger">
				<div class="ld-stat-value">${s.lost_doctypes}
					<span style="font-size:1rem;font-weight:400">(${pct}%)</span>
				</div>
				<div class="ld-stat-label">${__("Not accessible (lost)")}</div>
			</div>
		`);
	}

	// ── Render: App cards ──────────────────────────────────────────────────
	function render_apps(apps) {
		const $container = $(page.body).find(".ld-apps").empty();

		apps.forEach((app) => {
			const icon_badge = app.has_desktop_icon
				? `<span class="ld-badge b-green">🖥 ${__("has icon")}</span>`
				: `<span class="ld-badge b-gray">${__("no icon")}</span>`;

			const lost_badge =
				app.lost_doctypes > 0
					? `<span class="ld-badge b-red">⚠ ${app.lost_doctypes} ${__("lost")}</span>`
					: `<span class="ld-badge b-green">✓ ${__("all accessible")}</span>`;

			const modules_html = app.modules
				.map((mod) => {
					const chips = mod.doctypes
						.map((dt) => {
							const cls = [
								"ld-dt",
								dt.in_workspace ? "accessible" : "lost",
								dt.issingle ? "is-single" : "",
								dt.is_virtual ? "is-virtual" : "",
							]
								.filter(Boolean)
								.join(" ");

							const tags = [
								dt.issingle ? __("Single") : "",
								dt.is_virtual ? __("Virtual") : "",
								dt.custom ? __("Custom") : "",
							]
								.filter(Boolean)
								.join(", ");

							const paths_attr = frappe.utils.escape_html(JSON.stringify(dt.paths));

							return `<span
								class="${cls}"
								data-dt="${frappe.utils.escape_html(dt.name)}"
								data-paths="${paths_attr}"
								data-accessible="${dt.in_workspace ? 1 : 0}"
								title="${tags}"
							>${frappe.utils.escape_html(dt.name)}</span>`;
						})
						.join("");

					return `
					<div class="ld-module"
						data-module="${frappe.utils.escape_html(mod.name.toLowerCase())}">
						<div class="ld-module-header">
							${frappe.utils.escape_html(mod.name)}
							<span class="ld-module-stats">
								${__("{0} accessible / {1} lost", [mod.accessible, mod.lost])}
							</span>
						</div>
						<div class="ld-doctypes">${chips}</div>
					</div>`;
				})
				.join("");

			const card_html = `
				<div class="ld-app-card" data-app="${frappe.utils.escape_html(app.name)}">
					<div class="ld-app-header">
						<span class="ld-app-toggle">▾</span>
						<span class="ld-app-name">${frappe.utils.escape_html(app.name)}</span>
						${icon_badge}
						${lost_badge}
						<span class="ld-badge b-gray">${app.total_doctypes} ${__("DTs")}</span>
					</div>
					<div class="ld-app-body">
						${modules_html || `<div class="text-muted" style="font-size:0.85rem">${__("No DocTypes")}</div>`}
					</div>
				</div>`;
			$container.append(card_html);
		});
	}

	// ── Filters ────────────────────────────────────────────────────────────
	function apply_filters() {
		const is_filtering = current_filter !== "all" || search_query !== "";

		$(page.body)
			.find(".ld-dt")
			.each(function () {
				const $chip = $(this);
				const name = ($chip.data("dt") || "").toLowerCase();
				const accessible = !!parseInt($chip.data("accessible"));

				let show = true;
				if (current_filter === "lost" && accessible) show = false;
				if (current_filter === "accessible" && !accessible) show = false;
				if (search_query && !name.includes(search_query)) show = false;

				$chip.toggleClass("ld-hide", !show);
			});

		// hide modules with no visible chips (only when filtering)
		$(page.body)
			.find(".ld-module")
			.each(function () {
				if (!is_filtering) {
					$(this).removeClass("ld-hide");
					return;
				}
				const has_visible = $(this).find(".ld-dt:not(.ld-hide)").length > 0;
				$(this).toggleClass("ld-hide", !has_visible);
			});

		// hide app cards with no visible modules (only when filtering)
		$(page.body)
			.find(".ld-app-card")
			.each(function () {
				if (!is_filtering) {
					$(this).removeClass("ld-hide");
					return;
				}
				const has_visible = $(this).find(".ld-module:not(.ld-hide)").length > 0;
				$(this).toggleClass("ld-hide", !has_visible);
			});
	}

	// ── DocType chip click → show paths dialog ─────────────────────────────
	$(page.body).on("click", ".ld-dt", function () {
		const dt_name = $(this).data("dt");
		const accessible = !!parseInt($(this).data("accessible"));
		const paths = JSON.parse($(this).attr("data-paths") || "[]");

		const slug = dt_name.toLowerCase().replace(/ /g, "-");
		const open_btn = `
			<div style="margin-top:14px">
				<a href="/app/${slug}"
					class="btn btn-sm btn-primary"
					style="text-decoration:none"
					onclick="cur_dialog && cur_dialog.hide()">
					↗ ${__("Open DocType")}
				</a>
			</div>`;

		if (!accessible) {
			frappe.msgprint({
				title: dt_name,
				message: `<div>
					<div style="color:var(--red-600);margin-bottom:6px">
						⚠ ${__("Not accessible via UI — not found in any Workspace or Sidebar.")}
					</div>
					<div style="color:var(--text-muted);font-size:0.85rem">
						${__("You can still open it directly:")}
					</div>
					${open_btn}
				</div>`,
				indicator: "red",
			});
			return;
		}

		const paths_html = paths
			.map((p) => `<li style="margin:4px 0">📍 ${frappe.utils.escape_html(p)}</li>`)
			.join("");

		frappe.msgprint({
			title: dt_name,
			message: `<div>
				<div style="color:var(--green-700);margin-bottom:8px">
					✓ ${__("Accessible via UI")}
				</div>
				<strong>${__("Path")}:</strong>
				<ul style="margin:6px 0 0 0;padding-left:16px">${paths_html}</ul>
				${open_btn}
			</div>`,
			indicator: "green",
		});
	});

	// ── Toggle collapse ────────────────────────────────────────────────────
	$(page.body).on("click", ".ld-app-header", function () {
		$(this).closest(".ld-app-card").toggleClass("collapsed");
	});

	// ── Filter buttons ─────────────────────────────────────────────────────
	$(page.body).on("click", ".ld-filter-btn", function () {
		current_filter = $(this).data("filter");
		$(page.body).find(".ld-filter-btn").removeClass("active");
		$(this).addClass("active");
		apply_filters();
	});

	// ── Search ─────────────────────────────────────────────────────────────
	$(page.body).on("input", ".ld-search", function () {
		search_query = $(this).val().toLowerCase();
		apply_filters();
	});

	// ── Init ───────────────────────────────────────────────────────────────
	load_data();
};
