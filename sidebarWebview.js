var vscode			= require( 'vscode' );
var path			= require( 'path' );
var iconUtil		= require( './iconUtil' );

var STORAGE_KEY			= 'recentFilesAll.history';
var SORT_KEY			= 'recentFilesAll.sortDirection';
var SEARCH_HISTORY_KEY	= 'recentFilesAll.searchHistory';

function SidebarWebviewProvider( context ) {

	this._context			= context;
	this._view				= null;

	/* search state */
	this._searchMode		= false;
	this._searchQuery		= '';
	this._matchCase			= false;
	this._matchWholeWord	= false;
	this._useRegexp			= false;

	/* search history cache (in-memory to avoid globalState sync issues) */
	this._searchHistory		= context.globalState.get( SEARCH_HISTORY_KEY, [] );

}

SidebarWebviewProvider.prototype.resolveWebviewView = function( webviewView ) {

	var self, extPath;

	self		= this;
	this._view	= webviewView;
	extPath		= this._context.extensionPath;

	webviewView.webview.options = {
		enableScripts:	true,
		localResourceRoots: [
			vscode.Uri.file( path.join( extPath, 'icons' ) ),
			vscode.Uri.file( path.join( extPath, 'images' ) ),
			vscode.Uri.file( path.join( extPath, 'fonts' ) )
		]
	};

	this._fontUri = webviewView.webview.asWebviewUri(
		vscode.Uri.file( path.join( extPath, 'fonts', 'codicon.ttf' ) )
	).toString();

	webviewView.webview.html = this._getHtml();

	webviewView.webview.onDidReceiveMessage( function( message ) {

		self._handleMessage( message );

	} );

	webviewView.onDidChangeVisibility( function() {

		if ( self._view && self._view.visible ) {
			self._sendData();
		}

	} );

};

SidebarWebviewProvider.prototype._getHtml = function() {

	var self;

	self = this;

	return /*html*/ '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">' +
		'<meta name="viewport" content="width=device-width,initial-scale=1.0">' +
		'<meta http-equiv="Content-Security-Policy" ' +
		'content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; font-src vscode-webview-resource:; img-src https: data: vscode-webview-resource:">' +
		'<style>' +
		'* { margin:0; padding:0; box-sizing:border-box; }' +
		'body { font-family:var(--vscode-font-family); font-size:var(--vscode-font-size); ' +
			'color:var(--vscode-editor-foreground); background:transparent; overflow-x:hidden; }' +
		'.hidden { display:none !important; }' +
		'' +
		/* search bar */
		'#search-bar { padding:4px 8px; border-bottom:1px solid var(--vscode-panel-border); }' +
		'.search-row { display:flex; align-items:center; justify-content:space-between; }' +
		'.search-input-wrapper { flex:1; display:flex; align-items:center; min-width:0; }' +
		'#search-input { width:100%; padding:3px 6px; border:1px solid var(--vscode-input-border); ' +
			'background:var(--vscode-input-background); color:var(--vscode-input-foreground); ' +
			'border-radius:2px; font-size:var(--vscode-font-size); outline:none; }' +
		'#search-input:focus { border-color:var(--vscode-focusBorder); }' +
		'.search-right { display:flex; align-items:center; gap:2px; flex-shrink:0; margin-left:8px; }' +
		'.search-input-btns { display:flex; gap:1px; }' +
		'.search-input-btns button { background:none; border:1px solid transparent; color:var(--vscode-input-foreground); ' +
			'cursor:pointer; padding:1px 4px; font-size:11px; border-radius:2px; opacity:0.6; }' +
		'.search-input-btns button:hover { opacity:1; background:var(--vscode-list-hoverBackground); }' +
		'.search-input-btns button.active { opacity:1; color:var(--vscode-editorInfo-foreground); ' +
			'border-color:var(--vscode-focusBorder); }' +
		'#search-status { white-space:nowrap; font-size:var(--vscode-font-size); ' +
			'color:var(--vscode-descriptionForeground); display:inline-block; width:78px; overflow:hidden; text-overflow:ellipsis; text-align:right; }' +
		'' +
		/* file list */
		'#file-list { padding:0; }' +
		'.group-header { padding:4px 8px; font-weight:600; font-size:var(--vscode-font-size); ' +
			'color:var(--vscode-sideBarSectionHeader-foreground); ' +
			'background:var(--vscode-sideBarSectionHeader-background); cursor:pointer; ' +
			'user-select:none; text-transform:uppercase; letter-spacing:0.5px; }' +
		'.group-header:hover { background:var(--vscode-list-hoverBackground); }' +
		'.group-header .collapse-icon { display:inline-block; width:14px; }' +
		'.file-item { display:flex; align-items:center; padding:2px 8px 2px 4px; cursor:pointer; gap:4px; ' +
			'border-radius:2px; overflow:hidden; }' +
		'.file-item:hover { background:var(--vscode-list-hoverBackground); }' +
		'.file-item.selected { background:var(--vscode-list-activeSelectionBackground); ' +
			'color:var(--vscode-list-activeSelectionForeground); }' +
		'.file-icon { width:20px; height:20px; display:flex; align-items:center; justify-content:center; ' +
			'flex-shrink:0; }' +
		'.file-icon img { width:16px; height:16px; object-fit:contain; }' +
		'.file-label { flex:0 1 auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; min-width:0; }' +
		'.file-path { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; ' +
			'color:var(--vscode-descriptionForeground); font-size:90%; margin-left:6px; }' +
		'.file-actions { display:none; gap:2px; flex-shrink:0; margin-left:auto; padding-left:4px; }' +
		'.file-item:hover .file-actions { display:flex; }' +
		'.file-actions button { background:none; border:none; cursor:pointer; padding:3px 5px; ' +
			'border-radius:4px; font-size:13px; line-height:1; color:var(--vscode-icon-foreground); opacity:0.7; }' +
		'.file-actions button:hover { opacity:1; background:var(--vscode-toolbar-hoverBackground); }' +
		'.file-actions .fav-btn.active { color:var(--vscode-editorWarning-foreground); opacity:1; }' +
		'.empty-msg { padding:12px 8px; color:var(--vscode-descriptionForeground); text-align:center; }' +
		'.file-item.highlight { background:var(--vscode-editor-findMatchHighlightBackground); }' +
		'#tooltip { position:fixed; padding:4px 8px; font-size:var(--vscode-font-size); ' +
			'line-height:1.4; color:var(--vscode-editorHoverWidget-foreground); ' +
			'background:var(--vscode-editorHoverWidget-background); ' +
			'border:1px solid var(--vscode-editorHoverWidget-border); border-radius:4px; ' +
			'pointer-events:none; z-index:9999; white-space:nowrap; display:none; }' +
		'</style></head><body>' +
		'<div id="search-bar" class="hidden">' +
			'<div class="search-row">' +
				'<div class="search-input-wrapper">' +
					'<input id="search-input" placeholder="Find (↑↓ for history)">' +
				'</div>' +
				'<div class="search-right">' +
					'<div class="search-input-btns">' +
						'<button id="btn-match-case" data-tooltip="Match Case" class="active">Aa</button>' +
						'<button id="btn-match-whole-word" data-tooltip="Match Whole Word">ab</button>' +
						'<button id="btn-use-regexp" data-tooltip="Use Regular Expression">.*</button>' +
					'</div>' +
					'<span id="search-status">No results</span>' +
				'</div>' +
			'</div>' +
		'</div>' +
		'<div id="file-list"><div class="empty-msg">Loading…</div></div>' +
		'<div id="tooltip"></div>' +
		'<style>' +
		'.codicon { font:normal 16px/1 codicon; display:inline-block; text-decoration:none; text-rendering:auto; text-align:center; ' +
		'-webkit-font-smoothing:antialiased; user-select:none; }' +
		'@font-face { font-family:"codicon"; src:url("' + this._fontUri + '") format("truetype"); }' +
		'</style>' +
		'<script>' +
		'var vscode = acquireVsCodeApi();' +
		'var state = {' +
			'searchMode:false, searchQuery:"", matchCase:false, matchWholeWord:false, useRegexp:false,' +
			'sortDirection:"desc", favorites:[], recentFiles:[], totalCount:0, matchCount:0, ' +
			'history:[], collapsedFav:false, collapsedRec:false, historyIdx:-1, seq:0' +
		'};' +
		'' +
		'var starEmptySvg = "<svg width=\\"16\\" height=\\"16\\" viewBox=\\"0 0 16 16\\" fill=\\"none\\" stroke=\\"currentColor\\" stroke-width=\\"1.2\\"><path d=\\"M8 1.5l1.76 3.57 3.94.57-2.85 2.78.67 3.93L8 10.96l-3.52 1.85.67-3.93L2.3 5.64l3.94-.57L8 1.5z\\"/></svg>";' +
		'var starFullSvg = "<svg width=\\"16\\" height=\\"16\\" viewBox=\\"0 0 16 16\\"><path d=\\"M8 1.5l1.76 3.57 3.94.57-2.85 2.78.67 3.93L8 10.96l-3.52 1.85.67-3.93L2.3 5.64l3.94-.57L8 1.5z\\" fill=\\"currentColor\\"/></svg>";' +
		'var trashSvg = "<svg width=\\"16\\" height=\\"16\\" viewBox=\\"0 0 16 16\\"><path d=\\"M10 3V2.5A.5.5 0 009.5 2h-3a.5.5 0 00-.5.5V3H3.75a.25.25 0 00-.25.25v.5c0 .138.112.25.25.25h8.5a.25.25 0 00.25-.25v-.5A.25.25 0 0012.25 3H10zM4 5v7.5c0 .275.225.5.5.5h7c.275 0 .5-.225.5-.5V5H4z\\" fill=\\"currentColor\\"/></svg>";' +
		'' +
		'var $ = function(id) { return document.getElementById(id); };' +
		'var $searchBar = $("search-bar");' +
		'var $searchInput = $("search-input");' +
		'var $searchStatus = $("search-status");' +
		'var $fileList = $("file-list");' +
		'var $btnMatchCase = $("btn-match-case");' +
		'var $btnMatchWholeWord = $("btn-match-whole-word");' +
		'var $btnUseRegexp = $("btn-use-regexp");' +
		'' +
		'function updateToggles() {' +
			'$btnMatchCase.classList.toggle("active", state.matchCase);' +
			'$btnMatchWholeWord.classList.toggle("active", state.matchWholeWord);' +
			'$btnUseRegexp.classList.toggle("active", state.useRegexp);' +
		'}' +
		'' +
		'function esc(s) { return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\x27/g,"&#39;").replace(/"/g,"&quot;"); }' +
		'' +
		'function toggleFav(el) { vscode.postMessage({type:"toggleFavorite",path:el.dataset.path}); }' +
		'function delRec(el) { vscode.postMessage({type:"deleteRecord",path:el.dataset.path}); }' +
		'function openFile(el) { vscode.postMessage({type:"openFile",path:el.dataset.path}); }' +
		'function toggleCollapse(key) { state[key]=!state[key]; render(); }' +
		'' +
		'function render() {' +
			'var html, statusText;' +
			'' +
			'$searchBar.classList.toggle("hidden", !state.searchMode);' +
			'$searchInput.value = state.searchQuery || "";' +
			'updateToggles();' +
			'' +
			'statusText = state.matchCount === 0 && state.searchQuery' +
				'? "0 of " + state.totalCount' +
				': state.matchCount + " of " + state.totalCount;' +
			'$searchStatus.textContent = statusText;' +
			'$searchStatus.dataset.tooltip = statusText;' +
			'' +
			'html = "";' +
			'' +
			/* Favorites */
			'if (state.favorites.length > 0 || state.recentFiles.length === 0) {' +
				'html += "<div class=\\"group-header\\" onclick=\\"toggleCollapse(\x27collapsedFav\x27)\\">" +' +
					'"<span class=\\"collapse-icon\\">" + (state.collapsedFav ? "▶" : "▼") + "</span>" +' +
					'"⭐ Favorites (" + state.favorites.length + ")</div>";' +
				'if (!state.collapsedFav) {' +
					'if (state.favorites.length === 0) {' +
						'html += "<div class=\\"empty-msg\\">No favorites yet</div>";' +
					'} else {' +
						'for (var i = 0; i < state.favorites.length; i++) {' +
							'var f = state.favorites[i];' +
							'html += renderFileItem(f, true);' +
						'}' +
					'}' +
				'}' +
			'}' +
			'' +
			'if (state.recentFiles.length > 0) {' +
				'html += "<div class=\\"group-header\\" onclick=\\"toggleCollapse(\x27collapsedRec\x27)\\">" +' +
					'"<span class=\\"collapse-icon\\">" + (state.collapsedRec ? "▶" : "▼") + "</span>" +' +
					'"Recent Files (" + state.recentFiles.length + ")</div>";' +
				'if (!state.collapsedRec) {' +
					'for (var j = 0; j < state.recentFiles.length; j++) {' +
						'html += renderFileItem(state.recentFiles[j], false);' +
					'}' +
				'}' +
			'}' +
			'' +
			'if (!state.favorites.length && !state.recentFiles.length && !state.searchMode) {' +
				'html = "<div class=\\"empty-msg\\">Open a file to get started</div>";' +
			'}' +
			'' +
			'$fileList.innerHTML = html;' +
		'}' +
		'' +
		'function renderFileItem(item, isFav) {' +
			'var iconHtml, label, p;' +
			'' +
			'p = esc(item.path);' +
			'iconHtml = item.iconSvg || "";' +
			'label = (isFav ? "⭐ " : "") + esc(item.label);' +
			'' +
			'return "<div class=\\"file-item\\" data-path=\\"" + p + "\\" onclick=\\"openFile(this)\\">" +' +
				'"<span class=\\"file-icon\\">" + iconHtml + "</span>" +' +
				'"<span class=\\"file-label\\">" + label + "</span>" +' +
				'"<span class=\\"file-path\\">" + esc(item.description) + "</span>" +' +
				'"<div class=\\"file-actions\\">" +' +
				'"<button class=\\"fav-btn" + (isFav ? " active" : "") + "\\" " +' +
				'"onclick=\\"event.stopPropagation();toggleFav(this.parentElement.parentElement)\\"" +' +
				'" data-tooltip=\\"Toggle Favorite\\">" + (isFav ? starFullSvg : starEmptySvg) + "</button>" +' +
				'"<button onclick=\\"event.stopPropagation();delRec(this.parentElement.parentElement)\\"" +' +
				'" data-tooltip=\\"Delete Record\\">" + trashSvg + "</button></div></div>";' +
		'}' +
		'' +
		'window.addEventListener("message", function(event) {' +
			'var msg = event.data;' +
			'if (msg.type === "focusSearch") {' +
				'$searchInput.focus();' +
				'$searchInput.select();' +
				'return;' +
			'}' +
			'if (msg.type !== "updateData") return;' +
			'var d = msg.data;' +
			'if (d.seq && d.seq < state.seq) return;' +
			'state.seq = d.seq || state.seq;' +
			'state.searchMode = d.searchMode;' +
			'state.searchQuery = d.searchQuery || "";' +
			'state.matchCase = !!d.matchCase;' +
			'state.matchWholeWord = !!d.matchWholeWord;' +
			'state.useRegexp = !!d.useRegexp;' +
			'state.sortDirection = d.sortDirection || "desc";' +
			'state.favorites = d.favorites || [];' +
			'state.recentFiles = d.recentFiles || [];' +
			'state.totalCount = d.totalCount || 0;' +
			'state.matchCount = d.matchCount || 0;' +
			'state.history = d.history || [];' +
			'if (state.historyIdx >= state.history.length) { state.historyIdx = -1; }' +
			'render();' +
			'if (state.searchMode) { $searchInput.focus(); }' +
		'});' +
		'' +
		'var searchTimer = null;' +
		'' +
		'$searchInput.addEventListener("input", function() {' +
			'vscode.postMessage({type:"searchQuery", value: this.value});' +
			'if (searchTimer) { clearTimeout(searchTimer); }' +
			'searchTimer = setTimeout(function() {' +
				'if ($searchInput.value) {' +
					'vscode.postMessage({type:"searchAccept", value: $searchInput.value, matchCase: state.matchCase, matchWholeWord: state.matchWholeWord, useRegexp: state.useRegexp});' +
				'}' +
			'}, 1000);' +
		'});' +
		'' +
		'$searchInput.addEventListener("keydown", function(e) {' +
			'if (e.key === "Enter") {' +
				'if (searchTimer) { clearTimeout(searchTimer); }' +
				'vscode.postMessage({type:"searchAccept", value: this.value, matchCase: state.matchCase, matchWholeWord: state.matchWholeWord, useRegexp: state.useRegexp});' +
				'vscode.postMessage({type:"searchQuery", value: this.value});' +
				'state.historyIdx = -1;' +
			'}' +
			'if (e.key === "ArrowUp") {' +
				'if (searchTimer) { clearTimeout(searchTimer); }' +
				'if (state.history.length > 0) {' +
					'state.historyIdx = Math.min(state.historyIdx + 1, state.history.length - 1);' +
					'var entry = state.history[state.historyIdx];' +
					'$searchInput.value = typeof entry === "string" ? entry : entry.value;' +
					'if (typeof entry === "object") {' +
						'state.matchCase = !!entry.matchCase;' +
						'state.matchWholeWord = !!entry.matchWholeWord;' +
						'state.useRegexp = !!entry.useRegexp;' +
						'updateToggles();' +
					'}' +
					'state.seq++;' +
					'vscode.postMessage({type:"searchQuery", value: $searchInput.value, matchCase: state.matchCase, matchWholeWord: state.matchWholeWord, useRegexp: state.useRegexp, seq: state.seq});' +
				'}' +
				'e.preventDefault();' +
			'}' +
			'if (e.key === "ArrowDown") {' +
				'if (searchTimer) { clearTimeout(searchTimer); }' +
				'if (state.historyIdx >= 0) {' +
					'state.historyIdx--;' +
				'}' +
				'var entry = state.historyIdx >= 0 ? state.history[state.historyIdx] : null;' +
				'$searchInput.value = entry ? (typeof entry === "string" ? entry : entry.value) : (state.searchQuery || "");' +
				'if (typeof entry === "object") {' +
					'state.matchCase = !!entry.matchCase;' +
					'state.matchWholeWord = !!entry.matchWholeWord;' +
					'state.useRegexp = !!entry.useRegexp;' +
					'updateToggles();' +
				'}' +
				'state.seq++;' +
				'vscode.postMessage({type:"searchQuery", value: $searchInput.value, matchCase: state.matchCase, matchWholeWord: state.matchWholeWord, useRegexp: state.useRegexp, seq: state.seq});' +
				'e.preventDefault();' +
			'}' +
		'});' +
		'' +
		'function makeToggle(id, msgType) {' +
			'var el = $(id);' +
			'if (el) el.addEventListener("click", function() {' +
				'vscode.postMessage({type: msgType});' +
			'});' +
		'}' +
		'makeToggle("btn-match-case", "toggleMatchCase");' +
		'makeToggle("btn-match-whole-word", "toggleMatchWholeWord");' +
		'makeToggle("btn-use-regexp", "toggleUseRegexp");' +
		'' +
		'/* custom tooltip */' +
		'var tooltipEl = $("tooltip");' +
		'var tooltipTimer = null;' +
		'document.addEventListener("mouseover", function(e) {' +
			'var el = e.target.closest("[data-tooltip]");' +
			'if (el) {' +
				'if (tooltipTimer) { clearTimeout(tooltipTimer); }' +
				'tooltipTimer = setTimeout(function() {' +
					'var rect = el.getBoundingClientRect();' +
					'tooltipEl.textContent = el.dataset.tooltip;' +
					'tooltipEl.style.display = "block";' +
					'tooltipEl.style.left = Math.min(rect.left, window.innerWidth - tooltipEl.offsetWidth - 4) + "px";' +
					'tooltipEl.style.top = (rect.bottom + 4) + "px";' +
				'}, 300);' +
			'}' +
		'});' +
		'document.addEventListener("mouseout", function(e) {' +
			'if (e.target.closest("[data-tooltip]")) {' +
				'if (tooltipTimer) { clearTimeout(tooltipTimer); }' +
				'tooltipEl.style.display = "none";' +
			'}' +
		'});' +
		'' +
		'vscode.postMessage({type:"ready"});' +
		'</script></body></html>';

};

SidebarWebviewProvider.prototype._handleMessage = function( message ) {

	switch ( message.type ) {

		case 'ready':
			this._sendData();
			break;

		case 'searchQuery':
			this._searchQuery = message.value || '';

			if ( message.matchCase !== undefined ) {
				this._matchCase = !!message.matchCase;
				this._matchWholeWord = !!message.matchWholeWord;
				this._useRegexp = !!message.useRegexp;
			}

			this._sendData( message.seq || 0 );
			break;

		case 'searchAccept':
			this._searchQuery = message.value || '';
			this._addSearchHistory( message.value, message.matchCase, message.matchWholeWord, message.useRegexp );
			this._sendData();
			break;

		case 'toggleMatchCase':
			this._matchCase = ! this._matchCase;
			this._sendData();
			break;

		case 'toggleMatchWholeWord':
			this._matchWholeWord = ! this._matchWholeWord;
			this._sendData();
			break;

		case 'toggleUseRegexp':
			this._useRegexp = ! this._useRegexp;
			this._sendData();
			break;

		case 'toggleFavorite':
			if ( message.path ) { this._toggleFavorite( message.path ); }
			break;

		case 'deleteRecord':
			if ( message.path ) { this._deleteRecord( message.path ); }
			break;

		case 'openFile':
			if ( message.path ) { this._openFile( message.path ); }
			break;

		case 'editSearchQuery':
			if ( this._view && this._view.visible ) {
				this._view.webview.postMessage( { type: 'focusSearch' } );
			}
			break;

	}

};

SidebarWebviewProvider.prototype._sendData = function( seq ) {

	var history, sortDir, config, iconSetting, extPath;
	var favorites, nonFavorites, sortFn, self;
	var matchCount;

	if ( ! this._view || ! this._view.visible ) {
		return;
	}

	self			= this;
	history			= this._context.globalState.get( STORAGE_KEY, [] );
	sortDir			= this._context.globalState.get( SORT_KEY, 'desc' );
	config			= vscode.workspace.getConfiguration( 'recentFilesAll' );
	iconSetting		= config.get( 'icon', 'material' );
	extPath			= this._context.extensionPath;

	favorites		= [];
	nonFavorites	= [];

	history.forEach( function( item ) {

		if ( self._searchMode && ! self._matchesFilter( item ) ) {
			return;
		}

		if ( item.favorite ) {
			favorites.push( item );
		} else {
			nonFavorites.push( item );
		}

	} );

	sortFn = sortDir === 'asc'
		? function( a, b ) { return a.timestamp - b.timestamp; }
		: function( a, b ) { return b.timestamp - a.timestamp; };

	favorites.sort( sortFn );
	nonFavorites.sort( sortFn );

	matchCount = favorites.length + nonFavorites.length;

	/* build result data with icons */
	function buildItems( arr ) {

		return arr.map( function( item ) {

			var iconSvg, iconPath;

			iconSvg = '';

			if ( iconSetting !== 'none' ) {
				iconPath = iconUtil.getIconPath( extPath, item.path, iconSetting );

				if ( iconPath ) {

					if ( iconPath.dark ) {
						var uri = self._view.webview.asWebviewUri( iconPath.dark );
						iconSvg = '<img src="' + uri.toString() + '" alt="">';
					} else if ( iconPath instanceof vscode.ThemeIcon ) {
						iconSvg = '<span class="codicon codicon-' + iconPath.id + '"></span>';
					}

				}
			}

			return {
				path:		item.path,
				label:		item.label,
				description: item.description,
				timestamp:	item.timestamp,
				iconSvg:	iconSvg
			};

		} );

	}

	this._view.webview.postMessage( {
		type: 'updateData',
		data: {
			searchMode:		this._searchMode,
			searchQuery:	this._searchQuery || '',
			matchCase:		this._matchCase,
			matchWholeWord:	this._matchWholeWord,
			useRegexp:		this._useRegexp,
			sortDirection:	sortDir,
			favorites:		buildItems( favorites ),
			recentFiles:	buildItems( nonFavorites ),
			totalCount:		history.length,
			matchCount:		matchCount,
			seq:			seq || 0,
			history:		(this._searchHistory || []).map( function( h ) {
				return typeof h === 'string' ? { value: h, matchCase: false, matchWholeWord: false, useRegexp: false } : h;
			} )
		}
	} );

};

SidebarWebviewProvider.prototype._matchesFilter = function( item ) {

	var query, text;

	query = this._searchQuery;

	if ( ! query ) {
		return true;
	}

	text = item.label + ' ' + item.path;

	if ( ! this._matchCase ) {
		query	= query.toLowerCase();
		text	= text.toLowerCase();
	}

	if ( this._matchWholeWord ) {

		var pattern;

		pattern = this._useRegexp
			? query
			: query.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' );

		try {
			return new RegExp( '\\b' + pattern + '\\b', this._matchCase ? '' : 'i' ).test( text );
		} catch ( e ) {
			return false;
		}

	}

	if ( this._useRegexp ) {

		try {
			return new RegExp( query, this._matchCase ? '' : 'i' ).test( text );
		} catch ( e ) {
			return false;
		}

	}

	return text.indexOf( query ) !== -1;

};

SidebarWebviewProvider.prototype._toggleFavorite = function( filePath ) {

	var history;

	history = this._context.globalState.get( STORAGE_KEY, [] );
	history = history.map( function( h ) {

		if ( h.path === filePath ) {
			h.favorite = ! h.favorite;
		}

		return h;

	} );

	this._context.globalState.update( STORAGE_KEY, history );
	this._sendData();

};

SidebarWebviewProvider.prototype._deleteRecord = function( filePath ) {

	var history;

	history = this._context.globalState.get( STORAGE_KEY, [] );
	history = history.filter( function( h ) {
		return h.path !== filePath;
	} );

	this._context.globalState.update( STORAGE_KEY, history );
	this._sendData();

};

SidebarWebviewProvider.prototype._openFile = function( filePath ) {

	vscode.window.showTextDocument( vscode.Uri.file( filePath ) );

};

SidebarWebviewProvider.prototype._addSearchHistory = function( value, matchCase, matchWholeWord, useRegexp ) {

	var maxHistory;

	if ( ! value ) {
		return;
	}

	this._searchHistory = this._searchHistory.filter( function( h ) {
		var v = typeof h === 'string' ? h : h.value;
		return v !== value;
	} );
	this._searchHistory.unshift( { value: value, matchCase: !!matchCase, matchWholeWord: !!matchWholeWord, useRegexp: !!useRegexp } );

	maxHistory = vscode.workspace.getConfiguration( 'recentFilesAll' ).get( 'maxSearchHistory', 50 );
	this._searchHistory = this._searchHistory.slice( 0, maxHistory );

	this._context.globalState.update( SEARCH_HISTORY_KEY, this._searchHistory );

};

/* ─── expose methods for view/title commands ─── */

SidebarWebviewProvider.prototype.getSortDirection = function() {

	return this._context.globalState.get( SORT_KEY, 'desc' );

};

SidebarWebviewProvider.prototype.setSortDirection = function( dir ) {

	this._context.globalState.update( SORT_KEY, dir );
	this._sendData();

};

SidebarWebviewProvider.prototype.toggleSearch = function() {

	this._searchMode = ! this._searchMode;

	if ( ! this._searchMode ) {
		this._searchQuery	= '';
		this._matchCase		= false;
		this._matchWholeWord	= false;
		this._useRegexp		= false;
	}

	this._sendData();

};

SidebarWebviewProvider.prototype.toggleMatchCase = function() {

	this._matchCase = ! this._matchCase;
	this._sendData();

};

SidebarWebviewProvider.prototype.toggleMatchWholeWord = function() {

	this._matchWholeWord = ! this._matchWholeWord;
	this._sendData();

};

SidebarWebviewProvider.prototype.toggleUseRegexp = function() {

	this._useRegexp = ! this._useRegexp;
	this._sendData();

};

SidebarWebviewProvider.prototype.refresh = function() {

	this._sendData();

};

SidebarWebviewProvider.prototype.clearHistory = function() {

	var history;

	history = this._context.globalState.get( STORAGE_KEY, [] );
	history = history.filter( function( item ) {
		return item.favorite === true;
	} );

	this._context.globalState.update( STORAGE_KEY, history );
	this._sendData();

};

SidebarWebviewProvider.prototype.clearFavorites = function() {

	var history;

	history = this._context.globalState.get( STORAGE_KEY, [] );
	history = history.filter( function( item ) {
		return ! item.favorite;
	} );

	this._context.globalState.update( STORAGE_KEY, history );
	this._sendData();

};

module.exports = {
	SidebarWebviewProvider:	SidebarWebviewProvider,
	STORAGE_KEY:		STORAGE_KEY,
	SORT_KEY:			SORT_KEY,
	SEARCH_HISTORY_KEY:	SEARCH_HISTORY_KEY
};
