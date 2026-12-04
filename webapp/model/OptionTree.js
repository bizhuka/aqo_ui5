/** Options as a tree, the same folders as "Structure Search" of the GUI (LCL_TREE=>_INSERT_PARENT_PACKAGE) */
sap.ui.define([], function () {
	"use strict";

	const OptionTree = {
		/** ZPT_002 -> ZPT, ZPY047 -> ZPY, $TMP -> $TMP */
		getFolder: function (sPackage) {
			const iPos = sPackage.indexOf("_");
			if (iPos >= 0 && iPos < sPackage.length - 1) {
				return sPackage.slice(0, iPos);
			}
			return sPackage.replace(/\d.*$/, "");
		},

		/** @returns {Array<{folder: string, count: int, options: object[]}>} sorted folders with sorted options */
		build: function (aOptions) {
			const oFolders = new Map();
			aOptions.forEach((o) => {
				const sFolder = OptionTree.getFolder(o.PackageId);
				if (!oFolders.has(sFolder)) {
					oFolders.set(sFolder, { folder: sFolder, count: 0, options: [] });
				}
				const oFolder = oFolders.get(sFolder);
				oFolder.options.push(o);
				oFolder.count++;
			});

			// Not localeCompare: $ and _ are significant
			const fnCompare = (a, b) => (a < b ? -1 : (a > b ? 1 : 0));
			const aFolders = Array.from(oFolders.values()).sort((a, b) => fnCompare(a.folder, b.folder));
			aFolders.forEach((oFolder) => oFolder.options.sort((a, b) =>
				fnCompare(a.PackageId, b.PackageId) || fnCompare(a.OptionId, b.OptionId)));
			return aFolders;
		}
	};

	return OptionTree;
});
