/**
 * Comparison of 2 values of a field. Pure JavaScript, no controls.
 * Rules for tables are the same as in the GUI (ZAQO_EDITOR3_DIFF): whole rows first, then rows with the same key.
 *
 * Row of a result: { status, old, new, pair }, old / new = index of the line or -1 (filler)
 */
sap.ui.define([
	"zaqo/ui5/model/ValueCodec"
], function (ValueCodec) {
	"use strict";

	const STATUS = { EQUAL: "=", CHANGED: "~", ADDED: "+", REMOVED: "-", MOVED: "m" };

	// Limits against a frozen browser. Over the limits the result is still correct, but not the shortest one
	const MAX_EDITS = 2000;
	const MAX_PAIRS = 20000;
	const MAX_CHARS = 4000;

	// Lines less similar than this are shown as removed + added
	const MIN_SIMILAR_TEXT = 0.4;
	const MIN_SIMILAR_ROW = 0.5;

	/** Texts -> numbers, equal texts have the same number */
	function toNumbers(aOld, aNew) {
		const oMap = new Map();
		const fnNumber = (s) => {
			if (!oMap.has(s)) {
				oMap.set(s, oMap.size);
			}
			return oMap.get(s);
		};
		return [aOld.map(fnNumber), aNew.map(fnNumber)];
	}

	/** Myers O(ND). @returns {Array|null} pairs, null = too many differences */
	function myers(aOld, aNew) {
		const n = aOld.length;
		const m = aNew.length;
		const iMax = Math.min(n + m, MAX_EDITS);
		const iOffset = iMax + 1;
		const aV = new Int32Array(2 * iMax + 3);
		const aTrace = [];

		for (let d = 0; d <= iMax; d++) {
			// Only the used part of V is kept
			aTrace.push(aV.slice(iOffset - d - 1, iOffset + d + 2));
			for (let k = -d; k <= d; k += 2) {
				let x = k === -d || (k !== d && aV[iOffset + k - 1] < aV[iOffset + k + 1])
					? aV[iOffset + k + 1]
					: aV[iOffset + k - 1] + 1;
				let y = x - k;
				while (x < n && y < m && aOld[x] === aNew[y]) {
					x++;
					y++;
				}
				aV[iOffset + k] = x;
				if (x >= n && y >= m) {
					return backtrack(aTrace, n, m);
				}
			}
		}
		return null;
	}

	function backtrack(aTrace, n, m) {
		const aPairs = [];
		let x = n;
		let y = m;
		for (let d = aTrace.length - 1; d >= 0; d--) {
			const aV = aTrace[d];
			const iOffset = d + 1;
			const k = x - y;
			const iPrevK = k === -d || (k !== d && aV[iOffset + k - 1] < aV[iOffset + k + 1]) ? k + 1 : k - 1;
			const iPrevX = d === 0 ? 0 : aV[iOffset + iPrevK];
			const iPrevY = d === 0 ? 0 : iPrevX - iPrevK;
			while (x > iPrevX && y > iPrevY) {
				x--;
				y--;
				aPairs.push([x, y]);
			}
			x = iPrevX;
			y = iPrevY;
		}
		return aPairs.reverse();
	}

	/** Anchors = lines that are unique on both sides, for values with too many differences */
	function patience(aOld, aNew) {
		const oCount = new Map();
		const fnCount = (aLines, iSide) => aLines.forEach((v, i) => {
			const o = oCount.get(v) || { count: [0, 0], pos: [0, 0] };
			o.count[iSide]++;
			o.pos[iSide] = i;
			oCount.set(v, o);
		});
		fnCount(aOld, 0);
		fnCount(aNew, 1);
		const aUnique = [];
		oCount.forEach((o) => {
			if (o.count[0] === 1 && o.count[1] === 1) {
				aUnique.push(o.pos);
			}
		});
		aUnique.sort((a, b) => a[0] - b[0]);

		// The longest increasing sequence
		const aTails = [];
		const aPrev = new Array(aUnique.length).fill(-1);
		aUnique.forEach((aPos, i) => {
			let iLow = 0;
			let iHigh = aTails.length;
			while (iLow < iHigh) {
				const iMid = (iLow + iHigh) >> 1;
				if (aUnique[aTails[iMid]][1] < aPos[1]) {
					iLow = iMid + 1;
				} else {
					iHigh = iMid;
				}
			}
			aPrev[i] = iLow ? aTails[iLow - 1] : -1;
			aTails[iLow] = i;
		});
		const aResult = [];
		for (let i = aTails.length ? aTails[aTails.length - 1] : -1; i >= 0; i = aPrev[i]) {
			aResult.push(aUnique[i]);
		}
		return aResult.reverse();
	}

	/** Pairs [old, new] of equal elements in the same order */
	function lcs(aOldText, aNewText) {
		const [aOld, aNew] = toNumbers(aOldText, aNewText);
		const aPairs = [];

		let iStart = 0;
		while (iStart < aOld.length && iStart < aNew.length && aOld[iStart] === aNew[iStart]) {
			aPairs.push([iStart, iStart]);
			iStart++;
		}
		let iOldEnd = aOld.length;
		let iNewEnd = aNew.length;
		while (iOldEnd > iStart && iNewEnd > iStart && aOld[iOldEnd - 1] === aNew[iNewEnd - 1]) {
			iOldEnd--;
			iNewEnd--;
		}

		// Lines of 1 side only cannot be a part of the result
		const fnIndexes = (aLines, iEnd, oOther) => {
			const aResult = [];
			for (let i = iStart; i < iEnd; i++) {
				if (oOther.has(aLines[i])) {
					aResult.push(i);
				}
			}
			return aResult;
		};
		const aOldIndex = fnIndexes(aOld, iOldEnd, new Set(aNew.slice(iStart, iNewEnd)));
		const aNewIndex = fnIndexes(aNew, iNewEnd, new Set(aOld.slice(iStart, iOldEnd)));
		const aOldPart = aOldIndex.map((i) => aOld[i]);
		const aNewPart = aNewIndex.map((i) => aNew[i]);
		(myers(aOldPart, aNewPart) || patience(aOldPart, aNewPart)).forEach(([i, j]) => aPairs.push([aOldIndex[i], aNewIndex[j]]));

		for (let i = iOldEnd, j = iNewEnd; i < aOld.length; i++, j++) {
			aPairs.push([i, j]);
		}
		return aPairs;
	}

	/** Pairs of the most similar elements in the same order (sum of fnSimilar is maximal) */
	function pairSimilar(iOldCount, iNewCount, fnSimilar, fMin) {
		const aPairs = [];
		if (iOldCount * iNewCount > MAX_PAIRS) {
			for (let i = 0; i < Math.min(iOldCount, iNewCount); i++) {
				if (fnSimilar(i, i) >= fMin) {
					aPairs.push([i, i]);
				}
			}
			return aPairs;
		}

		const iWidth = iNewCount + 1;
		const aSum = new Float64Array((iOldCount + 1) * iWidth);
		const aSimilar = new Float64Array(iOldCount * iNewCount);
		for (let i = iOldCount - 1; i >= 0; i--) {
			for (let j = iNewCount - 1; j >= 0; j--) {
				const f = fnSimilar(i, j);
				aSimilar[i * iNewCount + j] = f >= fMin ? f : 0;
				aSum[i * iWidth + j] = Math.max(aSum[(i + 1) * iWidth + j], aSum[i * iWidth + j + 1],
					f >= fMin ? aSum[(i + 1) * iWidth + j + 1] + f : 0);
			}
		}
		for (let i = 0, j = 0; i < iOldCount && j < iNewCount;) {
			const fSimilar = aSimilar[i * iNewCount + j];
			const fSum = aSum[i * iWidth + j];
			if (fSimilar && fSum === aSum[(i + 1) * iWidth + j + 1] + fSimilar) {
				aPairs.push([i++, j++]);
			} else if (fSum === aSum[(i + 1) * iWidth + j]) {
				i++;
			} else {
				j++;
			}
		}
		return aPairs;
	}

	const fnWords = (s) => s.match(/[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu) || [];

	/** 0 .. 1, by words */
	function similarText(aOldWords, aNewWords) {
		if (!aOldWords.length && !aNewWords.length) {
			return 1;
		}
		const oCount = new Map();
		let iOld = 0;
		let iNew = 0;
		let iCommon = 0;
		aOldWords.forEach((s) => {
			oCount.set(s, (oCount.get(s) || 0) + 1);
			iOld += s.length;
		});
		aNewWords.forEach((s) => {
			iNew += s.length;
			const iCount = oCount.get(s) || 0;
			if (iCount) {
				oCount.set(s, iCount - 1);
				iCommon += s.length;
			}
		});
		return 2 * iCommon / (iOld + iNew);
	}

	/** Joins all parts of a side: [{ text, diff }] */
	function toParts(aTokens, oEqual) {
		const aParts = [];
		aTokens.forEach((s, i) => {
			const bDiff = !oEqual.has(i);
			const oLast = aParts[aParts.length - 1];
			if (oLast && oLast.diff === bDiff) {
				oLast.text += s;
			} else {
				aParts.push({ text: s, diff: bDiff });
			}
		});
		return aParts;
	}

	function createNormalizer(mOptions) {
		const bCase = !!(mOptions && mOptions.ignoreCase);
		const bSpaces = !!(mOptions && mOptions.ignoreSpaces);
		return (s) => {
			let sResult = s;
			if (bSpaces) {
				sResult = sResult.replace(/\s+/g, "");
			}
			return bCase ? sResult.toLowerCase() : sResult;
		};
	}

	/**
	 * Equal lines -> rows of the result
	 * @param {Array} aEqual pairs of equal lines
	 * @param {function} fnPair pairs of changed lines in a block ( iOldFrom, iOldTo, iNewFrom, iNewTo )
	 */
	function toRows(iOldCount, iNewCount, aEqual, fnPair) {
		const aRows = [];
		let iOld = 0;
		let iNew = 0;
		const fnBlock = (iOldTo, iNewTo) => {
			if (iOld < iOldTo && iNew < iNewTo) {
				fnPair(iOld, iOldTo, iNew, iNewTo).forEach(([i, j]) => {
					fnSingle(i, j);
					aRows.push({ status: STATUS.CHANGED, old: i, new: j });
					iOld = i + 1;
					iNew = j + 1;
				});
			}
			fnSingle(iOldTo, iNewTo);
		};
		const fnSingle = (iOldTo, iNewTo) => {
			while (iOld < iOldTo) {
				aRows.push({ status: STATUS.REMOVED, old: iOld++, new: -1 });
			}
			while (iNew < iNewTo) {
				aRows.push({ status: STATUS.ADDED, old: -1, new: iNew++ });
			}
		};
		aEqual.forEach(([i, j]) => {
			fnBlock(i, j);
			aRows.push({ status: STATUS.EQUAL, old: i, new: j });
			iOld = i + 1;
			iNew = j + 1;
		});
		fnBlock(iOldCount, iNewCount);
		return aRows;
	}

	/** Removed here and added there = moved */
	function markMoved(aRows, aOldKeys, aNewKeys) {
		const oRemoved = new Map();
		aRows.forEach((oRow, i) => {
			if (oRow.status === STATUS.REMOVED && aOldKeys[oRow.old] !== "") {
				const aList = oRemoved.get(aOldKeys[oRow.old]) || [];
				aList.push(i);
				oRemoved.set(aOldKeys[oRow.old], aList);
			}
		});
		aRows.forEach((oRow, i) => {
			if (oRow.status === STATUS.ADDED) {
				const aList = oRemoved.get(aNewKeys[oRow.new]);
				if (aList && aList.length) {
					const iPair = aList.shift();
					oRow.status = aRows[iPair].status = STATUS.MOVED;
					oRow.pair = iPair;
					aRows[iPair].pair = i;
				}
			}
		});
	}

	function finish(oResult, aOldKeys, aNewKeys, mOptions) {
		if (!mOptions || mOptions.moves !== false) {
			markMoved(oResult.rows, aOldKeys, aNewKeys);
		}
		const oCount = { added: 0, removed: 0, changed: 0, moved: 0, equal: 0 };
		const mName = { "=": "equal", "~": "changed", "+": "added", "-": "removed", m: "moved" };
		oResult.rows.forEach((oRow) => {
			// 2 rows = 1 move
			if (oRow.status !== STATUS.MOVED || oRow.old >= 0) {
				oCount[mName[oRow.status]]++;
			}
		});
		oResult.count = oCount;
		oResult.total = oCount.added + oCount.removed + oCount.changed + oCount.moved;
		return oResult;
	}

	const Diff = {
		STATUS: STATUS,

		lcs: lcs,

		/** Text -> lines, every kind of a line break */
		toLines: function (sText) {
			return sText === "" ? [] : sText.split(/\r\n|\r|\n/);
		},

		/**
		 * @param {string[]} aOld lines
		 * @param {string[]} aNew lines
		 * @param {object} [mOptions] { ignoreCase, ignoreSpaces, moves }
		 */
		compareLines: function (aOld, aNew, mOptions) {
			const fnNormal = createNormalizer(mOptions);
			const aOldKeys = aOld.map(fnNormal);
			const aNewKeys = aNew.map(fnNormal);
			const oWords = [new Map(), new Map()];
			const fnWordsOf = createNormalizer({ ignoreCase: mOptions && mOptions.ignoreCase });
			const fnGetWords = (iSide, aLines, i) => {
				if (!oWords[iSide].has(i)) {
					// Not of the key: there are no words without spaces
					oWords[iSide].set(i, fnWords(fnWordsOf(aLines[i].trim())));
				}
				return oWords[iSide].get(i);
			};
			const aRows = toRows(aOld.length, aNew.length, lcs(aOldKeys, aNewKeys), (iOldFrom, iOldTo, iNewFrom, iNewTo) =>
				// 1 line of 1 line is always the same line
				(aOld.length === 1 && aNew.length === 1 ? [[0, 0]] : pairSimilar(iOldTo - iOldFrom, iNewTo - iNewFrom, (i, j) =>
					similarText(fnGetWords(0, aOld, iOldFrom + i), fnGetWords(1, aNew, iNewFrom + j)), MIN_SIMILAR_TEXT))
					.map(([i, j]) => [iOldFrom + i, iNewFrom + j]));
			return finish({ kind: "lines", columns: null, rows: aRows, old: aOld, new: aNew }, aOldKeys, aNewKeys, mOptions);
		},

		/** Text of a cell, texts of nested values are short */
		cellText: function (vValue, oColumn, fnRowCount) {
			if (vValue === undefined || vValue === null) {
				return "";
			}
			if (oColumn.uiType === "range") {
				return ValueCodec.rangeToText(vValue);
			}
			if (oColumn.uiType === "table") {
				return fnRowCount ? fnRowCount(vValue.length) : String(vValue.length);
			}
			if (oColumn.uiType === "boolean") {
				return vValue ? "X" : "";
			}
			if (oColumn.fixed) {
				return ValueCodec.fixedText(vValue, oColumn);
			}
			return String(vValue);
		},

		/** Comparable text of a cell */
		_cellKey: function (vValue, oColumn, fnNormal) {
			if (ValueCodec.isNested(oColumn)) {
				return fnNormal(JSON.stringify((vValue || []).map((oRow) =>
					oColumn.columns.map((o) => Diff._cellKey(oRow[o.name], o, fnNormal)))));
			}
			return fnNormal(vValue === undefined || vValue === null ? "" : String(vValue));
		},

		/**
		 * @param {object[]} aOld rows
		 * @param {object[]} aNew rows
		 * @param {object[]} aColumns meta of columns
		 * @param {object} [mOptions] { ignoreCase, ignoreSpaces, moves }
		 */
		compareTable: function (aOld, aNew, aColumns, mOptions) {
			const fnNormal = createNormalizer(mOptions);
			const fnCells = (aRows) => aRows.map((oRow) => aColumns.map((o) => Diff._cellKey(oRow[o.name], o, fnNormal)));
			const aOldCells = fnCells(aOld);
			const aNewCells = fnCells(aNew);
			const aOldKeys = aOldCells.map((a) => JSON.stringify(a));
			const aNewKeys = aNewCells.map((a) => JSON.stringify(a));

			// The key of the table, else all columns without nested tables
			const aIndexes = aColumns.map((o, i) => i);
			const aUserKey = aIndexes.filter((i) => aColumns[i].isKey);
			const aKey = aUserKey.length ? aUserKey : aIndexes.filter((i) => !ValueCodec.isNested(aColumns[i]));
			const bUseKey = aKey.length > 0 && aKey.length < aColumns.length;
			const fnKey = (aCells) => JSON.stringify(aKey.map((i) => aCells[i]));
			const fnSimilar = (aOldRow, aNewRow) => aOldRow.filter((s, i) => s === aNewRow[i]).length / aColumns.length;

			const fnPairs = (iOldFrom, iOldTo, iNewFrom, iNewTo) => {
				const aPairs = [];
				const fnRest = (iOld1, iOld2, iNew1, iNew2) => {
					// Rows with other keys are other rows
					if (iOld1 < iOld2 && iNew1 < iNew2 && !(aUserKey.length && bUseKey)) {
						pairSimilar(iOld2 - iOld1, iNew2 - iNew1, (i, j) => fnSimilar(aOldCells[iOld1 + i], aNewCells[iNew1 + j]), MIN_SIMILAR_ROW)
							.forEach(([i, j]) => aPairs.push([iOld1 + i, iNew1 + j]));
					}
				};
				let iOld = iOldFrom;
				let iNew = iNewFrom;
				if (bUseKey) {
					lcs(aOldCells.slice(iOldFrom, iOldTo).map(fnKey), aNewCells.slice(iNewFrom, iNewTo).map(fnKey)).forEach(([i, j]) => {
						fnRest(iOld, iOldFrom + i, iNew, iNewFrom + j);
						aPairs.push([iOldFrom + i, iNewFrom + j]);
						iOld = iOldFrom + i + 1;
						iNew = iNewFrom + j + 1;
					});
				}
				fnRest(iOld, iOldTo, iNew, iNewTo);
				return aPairs;
			};

			const aRows = toRows(aOld.length, aNew.length, lcs(aOldKeys, aNewKeys), fnPairs);
			const aDiff = aColumns.map(() => false);
			aRows.forEach((oRow) => {
				if (oRow.status === STATUS.CHANGED) {
					oRow.cells = aIndexes.filter((i) => aOldCells[oRow.old][i] !== aNewCells[oRow.new][i]);
					oRow.cells.forEach((i) => {
						aDiff[i] = true;
					});
				}
			});
			const oResult = finish({ kind: "table", columns: aColumns, rows: aRows, old: aOld, new: aNew }, aOldKeys, aNewKeys, mOptions);

			// Added and removed rows: all filled columns (a moved row is the same in all columns)
			oResult.rows.forEach((oRow) => {
				const aCells = oRow.status === STATUS.ADDED ? aNewCells[oRow.new] : (oRow.status === STATUS.REMOVED ? aOldCells[oRow.old] : null);
				if (aCells) {
					aCells.forEach((s, i) => {
						aDiff[i] = aDiff[i] || (s !== "" && s !== "[]" && s !== "false");
					});
				}
			});
			oResult.diffColumns = aDiff;
			return oResult;
		},

		/** Any value of a field. Simple value = 1 line */
		compareValues: function (vOld, vNew, oMeta, mOptions) {
			if (oMeta.uiType === "table") {
				return Diff.compareTable(vOld || [], vNew || [], oMeta.columns, mOptions);
			}
			if (oMeta.uiType === "range") {
				const fnLines = (a) => (a || []).map(ValueCodec.rangeRowToText);
				return Diff.compareLines(fnLines(vOld), fnLines(vNew), mOptions);
			}
			const fnText = (v) => Diff.cellText(v, oMeta);
			return Diff.compareLines(Diff.toLines(fnText(vOld)), Diff.toLines(fnText(vNew)), mOptions);
		},

		/**
		 * Differences inside of 1 line
		 * @returns {{old: Array<{text: string, diff: boolean}>, new: Array}}
		 */
		compareChars: function (sOld, sNew, mOptions) {
			const fnNormal = createNormalizer(mOptions);
			const fnWhole = (s) => (s ? [{ text: s, diff: true }] : []);
			if (fnNormal(sOld) === fnNormal(sNew)) {
				return { old: sOld ? [{ text: sOld, diff: false }] : [], new: sNew ? [{ text: sNew, diff: false }] : [] };
			}
			if (sOld.length > MAX_CHARS || sNew.length > MAX_CHARS) {
				return { old: fnWhole(sOld), new: fnWhole(sNew) };
			}

			// Short values by characters, texts by words
			const bChars = !/\s/.test(sOld + sNew) || Math.max(sOld.length, sNew.length) <= 12;
			const fnTokens = bChars ? (s) => Array.from(s) : fnWords;
			const aOld = fnTokens(sOld);
			const aNew = fnTokens(sNew);
			const aPairs = lcs(aOld.map((s) => fnNormal(s)), aNew.map((s) => fnNormal(s)));
			// Single common characters of 2 different values are only a noise
			if (bChars && aPairs.length * 3 < Math.max(aOld.length, aNew.length)) {
				return { old: fnWhole(sOld), new: fnWhole(sNew) };
			}
			return {
				old: toParts(aOld, new Set(aPairs.map((a) => a[0]))),
				new: toParts(aNew, new Set(aPairs.map((a) => a[1])))
			};
		},

		/** @returns {Array<{from: int, to: int}>} blocks of differences, to = the last row */
		getBlocks: function (aRows) {
			const aBlocks = [];
			aRows.forEach((oRow, i) => {
				if (oRow.status === STATUS.EQUAL) {
					return;
				}
				const oLast = aBlocks[aBlocks.length - 1];
				if (oLast && oLast.to === i - 1) {
					oLast.to = i;
				} else {
					aBlocks.push({ from: i, to: i });
				}
			});
			return aBlocks;
		},

		/** Rows on the screen. @returns {Array<{row: int}|{gap: int}>} gap = number of hidden equal rows */
		getVisible: function (aRows, bOnlyDiff) {
			if (!bOnlyDiff) {
				return aRows.map((o, i) => ({ row: i }));
			}
			const aResult = [];
			aRows.forEach((oRow, i) => {
				const oLast = aResult[aResult.length - 1];
				if (oRow.status !== STATUS.EQUAL) {
					aResult.push({ row: i });
				} else if (oLast && oLast.gap) {
					oLast.gap++;
				} else {
					aResult.push({ gap: 1 });
				}
			});
			return aResult;
		}
	};

	return Diff;
});
