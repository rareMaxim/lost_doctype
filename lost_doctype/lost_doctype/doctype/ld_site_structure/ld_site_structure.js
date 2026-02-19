// Copyright (c) 2026, Maxim S and contributors
// For license information, please see license.txt

frappe.ui.form.on("LD Site Structure", {
	generate_structure(frm) {
		frm.call("generate_structure").then(() => {
			frm.refresh();
		});
	},
});
