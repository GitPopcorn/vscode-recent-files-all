const vscode		= require( 'vscode' );
const fs				= require( 'fs' );
const path			= require( 'path' );
const STORAGE_KEY	= 'recentFilesAll.history';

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

	context.subscriptions.push(
		vscode.commands.registerCommand( 'recentFilesAll.clearHistory', function() {

			context.globalState.update( STORAGE_KEY, [] );

			vscode.window.showInformationMessage(
				'Recent Files (All): All recent files cleared'
			);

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

	history		= context.globalState.get( STORAGE_KEY, [] );
	history 		= pruneMissingFilesFromHistory( context, history );
	maxItems		= vscode.workspace.getConfiguration( 'recentFilesAll' ).get( 'maxItems', 500 );

	/**
	 * Remove existing entry (case-insensitive on Windows)
	 */
	history = history.filter( function( item ) {
		return item.path.toLowerCase() !== realPath.toLowerCase();
	} );

	history.unshift( {
		path:				realPath,
		label:			path.basename( realPath ),
		description:	realPath,
		timestamp:		Date.now()
	} );

	history = history.slice( 0, maxItems );

	context.globalState.update( STORAGE_KEY, history );

}

/**
 * Check history, remove missing files (e.g. deleted temp files)
 */
function pruneMissingFilesFromHistory( context, history ) {

	var prunedHistory;

	prunedHistory = history.filter( function( item ) {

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

async function showRecentFiles( context ) {

	var history, quickPick;

	vscode.window.visibleTextEditors.forEach( function( editor ) {
		addUriToHistory( context, editor.document.uri );
	} );

	history = context.globalState.get( STORAGE_KEY, [] );

	if ( ! history.length ) {

		quickPick = vscode.window.createQuickPick();

		quickPick.placeholder 	= 'Recent files (all workspaces)';
		quickPick.items			= [
			{
				label: 'No recent files recorded yet',
				description: 'Open a file, then run this command again',
				alwaysShow: true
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
	quickPick.items					= getRecentFileQuickPickItems( history, '' );

	quickPick.onDidChangeValue( function( value ) {
		quickPick.items = getRecentFileQuickPickItems( history, value );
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

function getRecentFileQuickPickItems( history, filterValue ) {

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

			return {
				label:			item.label,
				description:	item.description,
				detail:			new Date( item.timestamp ).toLocaleString(),
				path:			item.path
			};

		} );

}

function deactivate() {}

module.exports = {
	activate,
	deactivate
};