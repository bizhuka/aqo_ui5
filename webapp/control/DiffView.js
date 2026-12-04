/**
 * 2 synchronized panes with aligned lines + nav bar (as in the ComparePlus plugin of Notepad++).
 * Only visible lines are rendered, all lines have the same height.
 */
sap.ui.define([
	"sap/base/security/encodeXML",
	"sap/ui/core/Control",
	"sap/ui/core/ResizeHandler",
	"zaqo/ui5/model/Diff",
	"zaqo/ui5/model/ValueCodec"
], function (encodeXML, Control, ResizeHandler, Diff, ValueCodec) {
	"use strict";

	const ROW_HEIGHT = 22;
	const OVERSCAN = 10;
	const LONG_TEXT = 60;
	const MAX_WIDTH = 42;
	const HEAD_WIDTH = 18;
	const SIDES = ["old", "new"];
	const MARK = { "=": "", "~": "≠", "+": "+", "-": "−", m: "↕" };
	const CLASS = { "=": "", "~": "zaqoDiffChanged", "+": "zaqoDiffAdded", "-": "zaqoDiffRemoved", m: "zaqoDiffMoved" };
	const MAP_WIDTH = 24;

	return Control.extend("zaqo.ui5.control.DiffView", {
		metadata: {
			events: {
				/** Click on a nested table, range or a long text: { row, column } */
				drill: {},
				/** { current, total } */
				position: {}
			}
		},

		renderer: {
			apiVersion: 2,
			render: function (oRm, oControl) {
				oRm.openStart("div", oControl).class("zaqoDiff").openEnd();
				SIDES.forEach((sSide) => {
					oRm.openStart("div").class("zaqoDiffPane").attr("data-side", sSide).attr("tabindex", "0").attr("role", "group").openEnd();
					oRm.openStart("div").class("zaqoDiffCanvas").openEnd();
					oRm.openStart("div").class("zaqoDiffHead").openEnd().close("div");
					oRm.openStart("div").class("zaqoDiffRows").openEnd().close("div");
					oRm.close("div").close("div");
				});
				oRm.openStart("canvas").class("zaqoDiffMap").attr("width", MAP_WIDTH).attr("aria-hidden", "true").openEnd().close("canvas");
				oRm.close("div");
			}
		},

		init: function () {
			this._result = null;
			this._options = {};
			this._visible = [];
			this._blocks = [];
			this._position = -1;
		},

		/**
		 * @param {object} oResult of Diff
		 * @param {object} mOptions { onlyDiff, keep, oldTitle, newTitle, compare, rowCount( n ), gapText( n ) }
		 */
		setResult: function (oResult, mOptions) {
			const iBlock = this._getBlock();
			this._result = oResult;
			this._options = mOptions;
			this._visible = Diff.getVisible(oResult.rows, mOptions.onlyDiff);
			const aVisibleIndex = [];
			this._visible.forEach((o, i) => {
				if (o.row !== undefined) {
					aVisibleIndex[o.row] = i;
				}
			});
			this._visibleIndex = aVisibleIndex;
			// Indexes of visible lines
			this._blocks = Diff.getBlocks(oResult.rows).map((o) => ({ from: aVisibleIndex[o.from], to: aVisibleIndex[o.to] }));
			this._position = -1;
			this._calcColumns();
			if (this._pane) {
				this._build();
				this._scrollTo(0);
				// The same comparison with other settings
				const oBlock = mOptions.keep && this._blocks[iBlock];
				if (oBlock) {
					this._goTo(oBlock.from);
					return;
				}
				this._renderRows();
			}
			this._firePosition();
		},

		/** Index of the current line, see setPosition */
		getPosition: function () {
			return this._position;
		},

		setPosition: function (iPosition) {
			if (this._pane && iPosition >= 0 && iPosition < this._visible.length) {
				this._goTo(iPosition);
			}
		},

		// ------------------------------------------------------------------ navigation

		/** "first", "prev", "next", "last", with wrap around */
		go: function (sWhere) {
			const iCount = this._blocks.length;
			if (!iCount || !this._pane) {
				return;
			}
			let iBlock;
			if (sWhere === "next") {
				iBlock = this._blocks.findIndex((o) => o.from > this._position);
			} else if (sWhere === "prev") {
				iBlock = this._blocks.map((o) => o.to < this._position).lastIndexOf(true);
			} else {
				iBlock = sWhere === "first" ? 0 : iCount - 1;
			}
			if (iBlock < 0) {
				iBlock = sWhere === "next" ? 0 : iCount - 1;
			}
			this._goTo(this._blocks[iBlock].from);
		},

		_goTo: function (iVisible) {
			this._position = iVisible;
			this._scrollTo(Math.max(0, iVisible * ROW_HEIGHT - this._pane.old.clientHeight / 3));
			this._showColumn(iVisible);
			this._renderRows();
			this._firePosition();
		},

		/** Scrolls to the 1st changed cell */
		_showColumn: function (iVisible) {
			const oRow = this._result.rows[this._visible[iVisible].row];
			if (!oRow || !oRow.cells) {
				return;
			}
			const oPane = this._pane.old;
			const aHead = Array.from(oPane.querySelectorAll(".zaqoDiffHead .zaqoDiffCell"));
			const oCell = aHead[this._columns.findIndex((o) => oRow.cells.includes(o.index))];
			const oNumber = oPane.querySelector(".zaqoDiffHead .zaqoDiffNumber");
			if (!oCell) {
				return;
			}
			const iLeft = oCell.offsetLeft - oNumber.offsetWidth;
			if (iLeft < oPane.scrollLeft || oCell.offsetLeft + oCell.offsetWidth > oPane.scrollLeft + oPane.clientWidth) {
				SIDES.forEach((s) => {
					this._pane[s].scrollLeft = iLeft;
				});
			}
		},

		_getBlock: function () {
			return this._blocks.findIndex((o) => this._position >= o.from && this._position <= o.to);
		},

		_firePosition: function () {
			this.fireEvent("position", { current: this._getBlock() + 1, total: this._blocks.length });
		},

		_scrollTo: function (iTop) {
			SIDES.forEach((s) => {
				this._pane[s].scrollTop = iTop;
			});
		},

		// ------------------------------------------------------------------ DOM

		onBeforeRendering: function () {
			this._detach();
		},

		onAfterRendering: function () {
			const oDom = this.getDomRef();
			this._pane = {
				old: oDom.querySelector("[data-side=old]"),
				new: oDom.querySelector("[data-side=new]")
			};
			this._map = oDom.querySelector("canvas");
			SIDES.forEach((sSide, i) => {
				const oPane = this._pane[sSide];
				const oOther = this._pane[SIDES[1 - i]];
				oPane.addEventListener("scroll", () => {
					// The same values do not raise the event of the other side again
					if (oOther.scrollTop !== oPane.scrollTop) {
						oOther.scrollTop = oPane.scrollTop;
					}
					if (oOther.scrollLeft !== oPane.scrollLeft) {
						oOther.scrollLeft = oPane.scrollLeft;
					}
					this._renderRows();
				});
				oPane.addEventListener("click", (oEvent) => this._onClick(oEvent));
				oPane.addEventListener("keydown", (oEvent) => {
					if (oEvent.key === "Enter") {
						this._onEnter(oEvent);
					}
				});
			});
			const fnDrag = (oEvent) => {
				if (oEvent.buttons & 1) {
					this._onMap(oEvent);
				}
			};
			this._map.addEventListener("mousedown", fnDrag);
			this._map.addEventListener("mousemove", fnDrag);
			this._resizeId = ResizeHandler.register(this, () => this._renderRows());
			this._build();
		},

		_detach: function () {
			if (this._resizeId) {
				ResizeHandler.deregister(this._resizeId);
				this._resizeId = null;
			}
			this._pane = null;
		},

		exit: function () {
			this._detach();
		},

		/** Widths in characters, the same for both sides */
		_calcColumns: function () {
			const oResult = this._result;
			if (oResult.kind === "lines") {
				const iMax = oResult.old.concat(oResult.new).reduce((n, s) => Math.max(n, s.length), 0);
				this._columns = [{ index: 0, width: iMax + 2 }];
				return;
			}
			const bHide = this._options.onlyDiff && oResult.diffColumns.includes(true);
			this._columns = oResult.columns.map((oColumn, i) => ({ index: i, meta: oColumn }))
				.filter((o) => !bHide || oResult.diffColumns[o.index]);
			this._columns.forEach((o) => {
				let iMax = Math.min(o.meta.label.length, HEAD_WIDTH);
				[oResult.old, oResult.new].forEach((aRows) => aRows.forEach((oRow) => {
					if (iMax < MAX_WIDTH) {
						iMax = Math.max(iMax, this._getText(oRow, o.index).length);
					}
				}));
				o.width = Math.min(Math.max(iMax, 4), MAX_WIDTH) + 2;
			});
		},

		_build: function () {
			if (!this._result || !this._pane) {
				return;
			}
			this.$().toggleClass("zaqoDiffTable", this._result.kind === "table");
			const iCount = Math.max(String(this._result.old.length).length, String(this._result.new.length).length);
			this._numberWidth = "calc(" + (iCount + 1) + "ch + 0.5rem)";
			SIDES.forEach((sSide) => {
				const oPane = this._pane[sSide];
				oPane.setAttribute("aria-label", this._options[sSide + "Title"] || "");
				let sHead = "";
				if (this._result.kind === "table") {
					sHead = '<div class="zaqoDiffRow">' + this._number("", "") + this._columns.map((o) =>
						'<span class="zaqoDiffCell" style="width:' + o.width + 'ch" title="' + encodeXML(o.meta.label + " (" + o.meta.name + ")") + '">'
						+ encodeXML(o.meta.label) + "</span>").join("") + "</div>";
				}
				oPane.querySelector(".zaqoDiffHead").innerHTML = sHead;
				const oCanvas = oPane.querySelector(".zaqoDiffCanvas");
				oCanvas.style.width = "calc(" + this._columns.reduce((n, o) => n + o.width, 0) + "ch + 1.5rem + " + this._numberWidth + ")";
				oCanvas.style.height = (this._visible.length * ROW_HEIGHT + (sHead ? ROW_HEIGHT : 0)) + "px";
			});
			this._renderRows(true);
		},

		_renderRows: function () {
			if (!this._result || !this._pane) {
				return;
			}
			const oPane = this._pane.old;
			const iFrom = Math.max(0, Math.floor(oPane.scrollTop / ROW_HEIGHT) - OVERSCAN);
			const iTo = Math.min(this._visible.length, Math.ceil((oPane.scrollTop + oPane.clientHeight) / ROW_HEIGHT) + OVERSCAN);
			const oBlock = this._blocks[this._getBlock()];
			SIDES.forEach((sSide) => {
				let sHtml = "";
				for (let i = iFrom; i < iTo; i++) {
					sHtml += this._rowHtml(i, sSide, !!oBlock && i >= oBlock.from && i <= oBlock.to);
				}
				const oRows = this._pane[sSide].querySelector(".zaqoDiffRows");
				oRows.style.transform = "translateY(" + iFrom * ROW_HEIGHT + "px)";
				oRows.innerHTML = sHtml;
			});
			this._drawMap();
		},

		_number: function (sMark, sNumber) {
			return '<span class="zaqoDiffNumber"><span class="zaqoDiffMark">' + sMark + '</span><span class="zaqoDiffNo" style="width:'
				+ this._numberWidth + '">' + sNumber + "</span></span>";
		},

		_getText: function (oRow, iColumn) {
			return Diff.cellText(oRow[this._result.columns[iColumn].name], this._result.columns[iColumn], this._options.rowCount)
				.replace(/[\r\n\t]+/g, " ⏎ ").slice(0, 1000);
		},

		_rowHtml: function (iVisible, sSide, bCurrent) {
			const oResult = this._result;
			const oItem = this._visible[iVisible];
			if (oItem.gap) {
				return '<div class="zaqoDiffRow zaqoDiffGap" data-i="' + iVisible + '"><span class="zaqoDiffGapText">⋯ '
					+ encodeXML(this._options.gapText(oItem.gap)) + "</span></div>";
			}
			const oRow = oResult.rows[oItem.row];
			const iIndex = oRow[sSide];
			const sCurrent = bCurrent ? " zaqoDiffCurrent" : "";
			if (iIndex < 0) {
				return '<div class="zaqoDiffRow zaqoDiffFiller' + sCurrent + '" data-i="' + iVisible + '">' + this._number("", "") + "</div>";
			}
			const oOther = oRow.status === Diff.STATUS.CHANGED ? oResult[sSide === "old" ? "new" : "old"][oRow[sSide === "old" ? "new" : "old"]] : null;
			const sCells = this._columns.map((oColumn) => {
				if (oResult.kind === "lines") {
					const sText = oResult[sSide][iIndex];
					return '<span class="zaqoDiffCell zaqoDiffLine">'
						+ (oOther === null ? encodeXML(sText) : this._charsHtml(sSide, sText, oOther)) + "</span>";
				}
				return this._cellHtml(oResult[sSide][iIndex], oOther, oRow, oColumn, sSide);
			}).join("");
			return '<div class="zaqoDiffRow ' + CLASS[oRow.status] + sCurrent + '" data-i="' + iVisible + '">'
				+ this._number(MARK[oRow.status], iIndex + 1) + sCells + "</div>";
		},

		_charsHtml: function (sSide, sText, sOther) {
			const oChars = sSide === "old" ? Diff.compareChars(sText, sOther, this._options.compare)
				: Diff.compareChars(sOther, sText, this._options.compare);
			return oChars[sSide].map((o) => (o.diff ? "<mark>" + encodeXML(o.text) + "</mark>" : encodeXML(o.text))).join("");
		},

		_cellHtml: function (oLine, oOther, oRow, oColumn, sSide) {
			const sText = this._getText(oLine, oColumn.index);
			const bDiff = !!oRow.cells && oRow.cells.includes(oColumn.index);
			let sHtml = encodeXML(sText);
			if (bDiff) {
				const sOther = this._getText(oOther, oColumn.index);
				// Nested tables can have the same number of rows
				sHtml = sText === sOther ? "<mark>" + sHtml + "</mark>" : this._charsHtml(sSide, sText, sOther);
			}
			let sClass = "zaqoDiffCell";
			if (bDiff) {
				sClass += " zaqoDiffCellChanged";
			}
			if (oColumn.meta.uiType === "numeric") {
				sClass += " zaqoDiffNumeric";
			}
			if (this._canDrill(oRow, oColumn.index)) {
				// Not <a>: lines are replaced by scrolling, the focus must stay in the pane
				sHtml = '<span class="zaqoDiffLink" role="link" data-c="' + oColumn.index + '">' + (sHtml || "…") + "</span>";
			}
			return '<span class="' + sClass + '" style="width:' + oColumn.width + 'ch" title="' + encodeXML(sText) + '">' + sHtml + "</span>";
		},

		_canDrill: function (oRow, iColumn) {
			const oMeta = this._result.columns[iColumn];
			const aValues = SIDES.map((s) => (oRow[s] < 0 ? undefined : this._result[s][oRow[s]][oMeta.name]));
			if (ValueCodec.isNested(oMeta)) {
				return aValues.some((v) => v && v.length);
			}
			return oMeta.uiType === "string" && aValues.some((v) => v && (v.length > LONG_TEXT || /[\r\n]/.test(v)));
		},

		_onClick: function (oEvent) {
			const oLine = oEvent.target.closest("[data-i]");
			if (!oLine) {
				return;
			}
			const iVisible = parseInt(oLine.getAttribute("data-i"), 10);
			const oRow = this._result.rows[this._visible[iVisible].row];
			const oLink = oEvent.target.closest("[data-c]");
			if (oLink) {
				oEvent.preventDefault();
				this.fireEvent("drill", { row: oRow, column: parseInt(oLink.getAttribute("data-c"), 10) });
				return;
			}
			if (oRow && oRow.pair !== undefined && oEvent.target.closest(".zaqoDiffMark")) {
				// The other place of a moved line
				this._goTo(this._visibleIndex[oRow.pair]);
				return;
			}
			// Keeps the text selected by the user
			if (!String(window.getSelection())) {
				this._position = iVisible;
				this._renderRows();
				this._firePosition();
			}
		},

		/** The 1st changed nested value of the current line */
		_onEnter: function (oEvent) {
			const oItem = this._visible[this._position];
			const oRow = oItem && this._result.rows[oItem.row];
			if (!oRow || this._result.kind !== "table") {
				return;
			}
			const aColumns = this._columns.map((o) => o.index).filter((i) => this._canDrill(oRow, i));
			const iChanged = aColumns.find((i) => oRow.cells && oRow.cells.includes(i));
			const iColumn = iChanged === undefined ? aColumns[0] : iChanged;
			if (iColumn !== undefined) {
				oEvent.preventDefault();
				oEvent.stopPropagation();
				this.fireEvent("drill", { row: oRow, column: iColumn });
			}
		},

		// ------------------------------------------------------------------ nav bar

		_onMap: function (oEvent) {
			oEvent.preventDefault();
			const oPane = this._pane.old;
			const fPart = oEvent.offsetY / this._map.clientHeight;
			this._scrollTo(fPart * this._visible.length * ROW_HEIGHT - oPane.clientHeight / 2);
		},

		_drawMap: function () {
			const iHeight = this._map.clientHeight;
			const oContext = this._map.getContext("2d");
			if (!iHeight || !oContext) {
				return;
			}
			this._map.height = iHeight;
			oContext.clearRect(0, 0, MAP_WIDTH, iHeight);

			const fRow = Math.min(iHeight / Math.max(1, this._visible.length), ROW_HEIGHT);
			const oStyle = window.getComputedStyle(this._map);
			const mColor = {};
			["added", "removed", "changed", "moved", "view"].forEach((s) => {
				mColor[s] = oStyle.getPropertyValue("--zaqoDiffMap-" + s).trim();
			});
			const mStatus = { "~": "changed", "+": "added", "-": "removed", m: "moved" };
			const iWidth = MAP_WIDTH / 2 - 2;
			this._blocks.forEach((oBlock) => {
				for (let i = oBlock.from; i <= oBlock.to; i++) {
					const oRow = this._result.rows[this._visible[i].row];
					oContext.fillStyle = mColor[mStatus[oRow.status]];
					SIDES.forEach((s, iSide) => {
						if (oRow[s] >= 0) {
							oContext.fillRect(1 + iSide * (iWidth + 2), i * fRow, iWidth, Math.max(2, fRow));
						}
					});
				}
			});

			const oPane = this._pane.old;
			oContext.strokeStyle = mColor.view;
			oContext.lineWidth = 2;
			oContext.strokeRect(1, oPane.scrollTop / ROW_HEIGHT * fRow + 1, MAP_WIDTH - 2,
				Math.max(6, Math.min(iHeight, oPane.clientHeight / ROW_HEIGHT * fRow) - 2));
		}
	});
});
