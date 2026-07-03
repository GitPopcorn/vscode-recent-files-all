var vscode			= require( 'vscode' );
var path			= require( 'path' );
var iconUtil		= require( './iconUtil' );

var STORAGE_KEY			= 'recentFilesAll.history';
var SORT_KEY			= 'recentFilesAll.sortDirection';


function createFileItem( item, isFavorite, iconSetting, extensionPath ) {

	var treeItem, label;

	label = ( isFavorite ? '⭐ ' : '' ) + item.label;

	treeItem = new vscode.TreeItem( label, vscode.TreeItemCollapsibleState.None );

	treeItem.path			= item.path;
	treeItem.isFavorite		= isFavorite;
	treeItem.timestamp		= item.timestamp;
	treeItem.description	= item.description;
	treeItem.contextValue	= 'recentFile';
	treeItem.tooltip		= item.description;

	treeItem.iconPath = iconUtil.getIconPath( extensionPath, item.path, iconSetting );

	treeItem.command = {
		command:		'vscode.open',
		title:			'Open File',
		arguments:		[ vscode.Uri.file( item.path ) ]
	};

	return treeItem;

}

function createGroupItem( label, count ) {

	var treeItem;

	treeItem = new vscode.TreeItem(
		label + ' (' + count + ')',
		vscode.TreeItemCollapsibleState.Expanded
	);

	treeItem.contextValue	= 'group';

	return treeItem;

}

function createSearchHeaderItem( query, matchCount, totalCount, matchCase, matchWholeWord, useRegexp, barWidth ) {

	var treeItem, keyword, statusText, aa, ab, re;
	var rightPart, padding, label, pipes;

	treeItem = new vscode.TreeItem( '', vscode.TreeItemCollapsibleState.None );

	barWidth	= barWidth || 50;
	keyword		= query || 'Find...';

	aa			= matchCase		? 'Aa' : '  ';
	ab			= matchWholeWord	? 'ab' : '  ';
	re			= useRegexp		? '.*' : '  ';

	if ( ! query || matchCount === 0 ) {
		statusText = 'No results';
	} else {
		statusText = matchCount + ' of ' + totalCount;

		/* compress spaces around "of" if too wide */
		if ( statusText.length > 10 ) {
			statusText = matchCount + ' of ' + totalCount;

			if ( statusText.length > 10 ) {
				/* keep compressing */
				var parts, a, b;

				parts	= statusText.split( ' of ' );
				a		= parts[ 0 ];
				b		= parts[ 1 ];

				if ( a.length + 1 + 2 + 1 + b.length > 10 ) {
					/* still too wide, clamp status */
					statusText = a + ' of…';
				}

				if ( statusText.length > 10 ) {
					statusText = a + '…';
				}

			}
		}
	}

	/* build: | keyword... | Aa | ab | .* | statusText | 🔎  */
	rightPart = ' | ' + aa + ' | ' + ab + ' | ' + re + ' | ' + statusText + ' | 🔎';

	pipes = 6; /* 6 pipe chars in the format */

	padding = barWidth - keyword.length - rightPart.length;

	if ( padding < 1 ) {
		padding = 1;
	}

	label = keyword + new Array( padding + 1 ).join( ' ' ) + rightPart;

	treeItem.label			= label;
	treeItem.description	= '';
	treeItem.contextValue	= 'searchHeader';
	treeItem.tooltip		= 'Click to edit search query';

	treeItem.command = {
		command:		'recentFilesAll.editSearchQuery',
		title:			'Edit Search Query',
		arguments:		[]
	};

	return treeItem;

}

function SidebarProvider( context ) {

	this._context				= context;
	this._onDidChangeTreeData	= new vscode.EventEmitter();
	this.onDidChangeTreeData	= this._onDidChangeTreeData.event;

	/* search state */
	this._searchMode		= false;
	this._searchQuery		= '';
	this._matchCase			= false;
	this._matchWholeWord	= false;
	this._useRegexp			= false;
	this._searchInputBox	= null;

}

SidebarProvider.prototype.refresh = function() {

	this._onDidChangeTreeData.fire();

};

SidebarProvider.prototype.getTreeItem = function( element ) {

	return element;

};

SidebarProvider.prototype.getChildren = function( element ) {

	if ( element ) {
		return element.children || [];
	}

	return this._getGroups();

};

SidebarProvider.prototype._matchesFilter = function( item ) {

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

SidebarProvider.prototype._getGroups = function() {

	var history, sortDir, config, iconSetting, extensionPath;
	var favorites, nonFavorites, sortFn, groups;
	var self;

	self			= this;
	history			= this._context.globalState.get( STORAGE_KEY, [] );
	sortDir			= this._context.globalState.get( SORT_KEY, 'desc' );
	config			= vscode.workspace.getConfiguration( 'recentFilesAll' );
	iconSetting		= config.get( 'icon', 'material' );
	extensionPath	= this._context.extensionPath;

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

	groups = [];

	/* search header (when search mode is on) */
	if ( this._searchMode ) {

		var header, totalCount, barWidth;

		totalCount	= favorites.length + nonFavorites.length;
		barWidth	= config.get( 'searchBarWidth', 50 );

		header = createSearchHeaderItem(
			this._searchQuery,
			totalCount,
			history.length,
			this._matchCase,
			this._matchWholeWord,
			this._useRegexp,
			barWidth
		);

		groups.push( header );

	}

	if ( favorites.length > 0 ) {

		var favoriteItems, favGroup;

		favoriteItems = favorites.map( function( item ) {
			return createFileItem( item, true, iconSetting, extensionPath );
		} );

		favGroup			= createGroupItem( '⭐ Favorites', favorites.length );
		favGroup.children	= favoriteItems;
		groups.push( favGroup );

	}

	if ( nonFavorites.length > 0 ) {

		var recentItems, recentGroup;

		recentItems = nonFavorites.map( function( item ) {
			return createFileItem( item, false, iconSetting, extensionPath );
		} );

		recentGroup			= createGroupItem( 'Recent Files', nonFavorites.length );
		recentGroup.children	= recentItems;
		groups.push( recentGroup );

	}

	return groups;

};

/* ─── sorting ─── */

SidebarProvider.prototype.getSortDirection = function() {

	return this._context.globalState.get( SORT_KEY, 'desc' );

};

SidebarProvider.prototype.setSortDirection = function( dir ) {

	this._context.globalState.update( SORT_KEY, dir );
	this.refresh();

};

/* ─── crud ─── */

SidebarProvider.prototype.deleteRecord = function( item ) {

	var history;

	history = this._context.globalState.get( STORAGE_KEY, [] );
	history = history.filter( function( h ) {
		return h.path !== item.path;
	} );

	this._context.globalState.update( STORAGE_KEY, history );
	this.refresh();

};

SidebarProvider.prototype.toggleFavorite = function( item ) {

	var history;

	history = this._context.globalState.get( STORAGE_KEY, [] );
	history = history.map( function( h ) {

		if ( h.path === item.path ) {
			h.favorite = ! h.favorite;
		}

		return h;

	} );

	this._context.globalState.update( STORAGE_KEY, history );
	this.refresh();

};

/* ─── search ─── */

SidebarProvider.prototype.toggleSearch = function() {

	var self;

	self = this;

	if ( this._searchMode ) {
		this._hideSearch();
		return;
	}

	this._searchMode		= true;
	this._searchQuery		= '';

	vscode.commands.executeCommand( 'setContext', 'recentFilesAll:searchMode', true );

	/* InputBox */
	this._searchInputBox = vscode.window.createInputBox();
	this._searchInputBox.title			= 'Search Recent Files — No results';
	this._searchInputBox.placeholder	= 'Find';
	this._searchInputBox.ignoreFocusOut	= true;
	this._searchInputBox.value			= this._searchQuery;

	this._searchInputBox.onDidChangeValue( function( value ) {

		self._searchQuery = value;
		self._updateInputBoxTitle();
		self.refresh();

	} );

	this._searchInputBox.onDidHide( function() {

		self._hideSearch();

	} );

	this._updateInputBoxTitle();
	this.refresh();
	this._searchInputBox.show();

};

SidebarProvider.prototype._hideSearch = function() {

	this._searchMode		= false;
	this._searchQuery		= '';
	this._matchCase			= false;
	this._matchWholeWord	= false;
	this._useRegexp			= false;

	vscode.commands.executeCommand( 'setContext', 'recentFilesAll:searchMode', false );

	if ( this._searchInputBox ) {
		this._searchInputBox.hide();
		this._searchInputBox.dispose();
		this._searchInputBox = null;
	}

	this.refresh();

};

SidebarProvider.prototype._updateInputBoxTitle = function() {

	var history, matchCount, totalCount, status, self;

	if ( ! this._searchInputBox ) {
		return;
	}

	self		= this;
	history		= this._context.globalState.get( STORAGE_KEY, [] );
	totalCount	= history.length;

	matchCount = history.filter( function( item ) {
		return self._matchesFilter( item );
	} ).length;

	if ( ! this._searchQuery || matchCount === 0 ) {
		status = 'No results';
	} else {
		status = matchCount + ' of ' + totalCount;
	}

	this._searchInputBox.title = 'Search Recent Files — ' + status;

};

SidebarProvider.prototype.editSearchQuery = function() {

	if ( this._searchInputBox ) {
		this._searchInputBox.show();
		this._searchInputBox.value = this._searchQuery;
	}

};

/* ─── search toggles ─── */

SidebarProvider.prototype.toggleMatchCase = function() {

	this._matchCase = ! this._matchCase;
	this._updateInputBoxTitle();
	this.refresh();

};

SidebarProvider.prototype.toggleMatchWholeWord = function() {

	this._matchWholeWord = ! this._matchWholeWord;
	this._updateInputBoxTitle();
	this.refresh();

};

SidebarProvider.prototype.toggleUseRegexp = function() {

	this._useRegexp = ! this._useRegexp;
	this._updateInputBoxTitle();
	this.refresh();

};

module.exports = {
	SidebarProvider:	SidebarProvider,
	STORAGE_KEY:		STORAGE_KEY,
	SORT_KEY:			SORT_KEY
};
