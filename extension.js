var vscode				= require( 'vscode' );
var fs					= require( 'fs' );
var path				= require( 'path' );
var iconUtil			= require( './iconUtil' );
var sidebarWebview		= require( './sidebarWebview' );
var STORAGE_KEY			= sidebarWebview.STORAGE_KEY;
var maxItemsDefault		= 500;
var _provider; // Module-level reference for sidebar refresh

function normalizePath( filePath ) {

	return filePath.replace( /^([a-zA-Z0-9]+:)/, function( match ) {
		return match.toUpperCase();
	} );

}

function activate( context ) {

	context.subscriptions.push(
		vscode.window.onDidChangeActiveTextEditor( function( editor ) {

			if ( editor && editor.document && editor.document.uri ) {
				addUriToHistory( context, editor.document.uri );
			}

		} )
	);

	context.subscriptions.push(
		vscode.commands.registerCommand( 'recentFilesAll.show', function() {
			showRecentFiles( context );
		} )
	);

	context.subscriptions.push(
		vscode.commands.registerCommand( 'recentFilesAll.addFile', function( filePath ) {
			addPathToHistory( context, filePath );
		} )
	);

	/**
	 * Sidebar WebviewView provider
	 */
	_provider = new sidebarWebview.SidebarWebviewProvider( context );

	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider( 'recentFilesAll.sidebar', _provider, {
			webviewOptions: {
				retainContextWhenHidden: true
			}
		} )
	);

	context.subscriptions.push(
		vscode.commands.registerCommand( 'recentFilesAll.clearAllMissing', function() {
			showClearMissingFiles( context );
		} )
	);

	context.subscriptions.push(
		vscode.commands.registerCommand( 'recentFilesAll.clearAllRecords', function() {
			showClearAllRecords( context );
		} )
	);

	context.subscriptions.push(
		vscode.commands.registerCommand( 'recentFilesAll.sortAscending', function() {
			_provider.setSortDirection( 'asc' );
		} )
	);

	context.subscriptions.push(
		vscode.commands.registerCommand( 'recentFilesAll.sortDescending', function() {
			_provider.setSortDirection( 'desc' );
		} )
	);

	context.subscriptions.push(
		vscode.commands.registerCommand( 'recentFilesAll.searchInSidebar', function() {
			if ( _provider ) {
				_provider.toggleSearch();
			}
		} )
	);

	context.subscriptions.push(
		vscode.commands.registerCommand( 'recentFilesAll.refresh', function() {
			if ( _provider ) {
				_provider.refresh();
			}
		} )
	);

	context.subscriptions.push(
		vscode.commands.registerCommand( 'recentFilesAll.toggleMatchCase', function() {
			if ( _provider ) {
				_provider.toggleMatchCase();
			}
		} )
	);

	context.subscriptions.push(
		vscode.commands.registerCommand( 'recentFilesAll.toggleMatchWholeWord', function() {
			if ( _provider ) {
				_provider.toggleMatchWholeWord();
			}
		} )
	);

	context.subscriptions.push(
		vscode.commands.registerCommand( 'recentFilesAll.toggleUseRegexp', function() {
			if ( _provider ) {
				_provider.toggleUseRegexp();
			}
		} )
	);

	/**
	 * Capture current file on startup
	 */
	if ( vscode.window.activeTextEditor ) {
		addUriToHistory( context, vscode.window.activeTextEditor.document.uri );
	}

	setTimeout( function() {

		vscode.window.visibleTextEditors.forEach( function( editor ) {

			if ( editor && editor.document && editor.document.uri ) {
				addUriToHistory( context, editor.document.uri );
			}

		} );

	}, 1000 );

}

function addUriToHistory( context, uri ) {

	if ( ! uri || uri.scheme !== 'file' ) {
		return;
	}

	addPathToHistory( context, uri.fsPath );

}

function addPathToHistory( context, filePath ) {

	var realPath, history, maxItems;

	if ( ! filePath ) {
		return;
	}

	try {
		realPath = fs.realpathSync( filePath );

		if ( ! fs.statSync( realPath ).isFile() ) {
			return;
		}
	} catch ( error ) {
		return;
	}

	realPath	= normalizePath( realPath );

	history		= context.globalState.get( STORAGE_KEY, [] );
	history		= pruneMissingFilesFromHistory( context, history );
	maxItems		= vscode.workspace.getConfiguration( 'recentFilesAll' ).get( 'maxItems' );
	maxItems 	= parseInt( maxItems, 10 );
	if ( isNaN( maxItems ) || maxItems < 1 ) { maxItems = maxItemsDefault; }

	/**
	 * Preserve favorite flag when re-adding
	 */
	var existingFav = false;

	history = history.filter( function( item ) {

		if ( item.path.toLowerCase() === realPath.toLowerCase() ) {
			if ( item.favorite ) {
				existingFav = true;
			}
			return false;
		}

		return true;

	} );

	history.unshift( {
		path:			realPath,
		label:			path.basename( realPath ),
		description:	realPath,
		timestamp:		Date.now(),
		favorite:		existingFav
	} );

	history = history.slice( 0, maxItems );

	context.globalState.update( STORAGE_KEY, history );

	if ( _provider ) {
		_provider.refresh();
	}

}

/**
 * Check history, remove missing files (e.g. deleted temp files)
 */
function pruneMissingFilesFromHistory( context, history ) {

	var prunedHistory;

	prunedHistory = history.filter( function( item ) {

		if ( item.favorite ) {
			return true;
		}

		try {
			return fs.statSync( item.path ).isFile();
		} catch ( error ) {
			return false;
		}

	} );

	if ( prunedHistory.length !== history.length ) {
		context.globalState.update( STORAGE_KEY, prunedHistory );
	}

	return prunedHistory;

}

async function showClearMissingFiles( context ) {

	var choice;

	choice = await vscode.window.showQuickPick(
		[
			{
				label:			'Clear Missing Files in History',
				description:	'Remove history records whose files no longer exist',
				mode:			'history'
			},
			{
				label:			'Clear Missing Files in Favorites',
				description:	'Remove favorite records whose files no longer exist',
				mode:			'favorites'
			},
			{
				label:			'Clear Missing Files in Both',
				description:	'Remove history and favorite records whose files no longer exist',
				mode:			'both'
			},
			{
				label:			'Cancel',
				description:	'Do nothing',
				mode:			'cancel'
			}
		],
		{
			placeHolder: 'Recent Files (All): Clear All Missing Files'
		}
	);

	if ( ! choice || choice.mode === 'cancel' ) {
		return;
	}

	clearMissingFiles( context, choice.mode );

}

function recordsMatchMode( item, mode ) {

	var isFavorite = item.favorite === true;

	if ( mode === 'both' ) {
		return true;
	}

	return mode === 'favorites' ? isFavorite : ! isFavorite;

}

async function clearMissingFiles( context, mode ) {

	var history, remaining, missing, choice;

	history		= context.globalState.get( STORAGE_KEY, [] );
	remaining	= [];
	missing		= [];

	history.forEach( function( item ) {

		if ( ! recordsMatchMode( item, mode ) ) {
			remaining.push( item );
			return;
		}

		try {
			if ( fs.statSync( item.path ).isFile() ) {
				remaining.push( item );
			} else {
				missing.push( item );
			}
		} catch ( error ) {
			missing.push( item );
		}

	} );

	if ( ! missing.length ) {
		vscode.window.showInformationMessage( 'Recent Files (All): No missing files found' );
		return;
	}

	choice = await vscode.window.showWarningMessage(
		'About to delete ' + missing.length + ' records',
		'Delete'
	);

	if ( choice !== 'Delete' ) {
		return;
	}

	context.globalState.update( STORAGE_KEY, remaining );

	if ( _provider ) {
		_provider.refresh();
	}

	vscode.window.showInformationMessage(
		'Recent Files (All): ' + missing.length + ' records deleted'
	);

}

async function showClearAllRecords( context ) {

	var choice;

	choice = await vscode.window.showQuickPick(
		[
			{
				label:			'Clear History',
				description:	'Clear recent files history (keep favorites)',
				mode:			'history'
			},
			{
				label:			'Clear Favorites',
				description:	'Clear favorite records (keep history)',
				mode:			'favorites'
			},
			{
				label:			'Clear All Records',
				description:	'Clear history and favorites',
				mode:			'both'
			},
			{
				label:			'Cancel',
				description:	'Do nothing',
				mode:			'cancel'
			}
		],
		{
			placeHolder: 'Recent Files (All): Clear All Records'
		}
	);

	if ( ! choice || choice.mode === 'cancel' ) {
		return;
	}

	clearRecords( context, choice.mode );

}

async function clearRecords( context, mode ) {

	var history, remaining, count, choice;

	history		= context.globalState.get( STORAGE_KEY, [] );
	remaining	= [];

	history.forEach( function( item ) {

		if ( ! recordsMatchMode( item, mode ) ) {
			remaining.push( item );
		}

	} );

	count = history.length - remaining.length;

	if ( ! count ) {
		vscode.window.showInformationMessage( 'Recent Files (All): No records to delete' );
		return;
	}

	choice = await vscode.window.showWarningMessage(
		'About to delete ' + count + ' records',
		'Delete'
	);

	if ( choice !== 'Delete' ) {
		return;
	}

	context.globalState.update( STORAGE_KEY, remaining );

	if ( _provider ) {
		_provider.refresh();
	}

	vscode.window.showInformationMessage(
		'Recent Files (All): ' + count + ' records deleted'
	);

}

async function showRecentFiles( context ) {

	var history, quickPick, config, iconSetting, showTimestamp;

	config			= vscode.workspace.getConfiguration( 'recentFilesAll' );
	iconSetting		= config.get( 'icon', 'material' );
	showTimestamp	= config.get( 'showTimestamp', true );

	vscode.window.visibleTextEditors.forEach( function( editor ) {
		addUriToHistory( context, editor.document.uri );
	} );

	history = context.globalState.get( STORAGE_KEY, [] );

	if ( ! history.length ) {

		quickPick = vscode.window.createQuickPick();

		quickPick.placeholder	= 'Recent files (all workspaces)';
		quickPick.items			= [
			{
				label:			'No recent files recorded yet',
				description:	'Open a file, then run this command again',
				alwaysShow:		true
			}
		];

		quickPick.onDidAccept( function() {
			quickPick.hide();
		} );

		quickPick.onDidHide( function() {
			quickPick.dispose();
		} );

		quickPick.show();

		return;

	}

	quickPick = vscode.window.createQuickPick();

	quickPick.placeholder			= 'Recent files (all workspaces) — type to filter';
	quickPick.matchOnDescription	= true;
	quickPick.matchOnDetail			= true;
	quickPick.sortByLabel			= false;
	quickPick.items					= getRecentFileQuickPickItems( context, history, '', iconSetting, showTimestamp );

	quickPick.onDidChangeValue( function( value ) {
		quickPick.items = getRecentFileQuickPickItems( context, history, value, iconSetting, showTimestamp );
	} );

	quickPick.onDidAccept( function() {

		var selected = quickPick.selectedItems[0];

		if ( selected && selected.path ) {
			quickPick.hide();
			vscode.window.showTextDocument( vscode.Uri.file( selected.path ) );
		}

	} );

	quickPick.onDidHide( function() {
		quickPick.dispose();
	} );

	quickPick.show();

}

function getRecentFileQuickPickItems( context, history, filterValue, iconSetting, showTimestamp ) {

	var query;

	query = String( filterValue || '' ).toLowerCase();

	return history
		.filter( function( item ) {

			if ( ! query ) {
				return true;
			}

			return (
				item.label.toLowerCase().includes( query ) ||
				item.description.toLowerCase().includes( query ) ||
				item.path.toLowerCase().includes( query )
			);

		} )
		.map( function( item ) {

			var entry = {
				label:			item.label,
				description:	item.description,
				path:			item.path
			};

			var iconPath = iconUtil.getIconPath( context.extensionPath, item.path, iconSetting );

			if ( iconPath !== undefined ) {
				entry.iconPath = iconPath;
			}

			if ( showTimestamp ) {
				entry.detail = new Date( item.timestamp ).toLocaleString();
			}

			return entry;

		} );

}

function deactivate() {}

module.exports = {
	activate,
	deactivate
};
