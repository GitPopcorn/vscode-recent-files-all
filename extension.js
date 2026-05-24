const vscode				= require( 'vscode' );
const fs						= require( 'fs' );
const path					= require( 'path' );
const STORAGE_KEY			= 'recentFilesAll.history';
const maxItemsDefault	= 500;

/**
 * Maps file extensions and full filenames to Material Icon Theme SVG names.
 * SVGs live at: icons/<name>.svg (bundled with the extension)
 */
const EXTENSION_ICON_MAP = {

	// Full filename matches (checked first)
	'dockerfile':				'docker',
	'docker-compose.yml':		'docker',
	'docker-compose.yaml':		'docker',
	'.gitignore':				'git',
	'.gitattributes':			'git',
	'.env':						'tune',
	'.env.local':				'tune',
	'.env.production':			'tune',
	'package.json':				'nodejs',
	'package-lock.json':		'nodejs',
	'yarn.lock':				'yarn',
	'cargo.toml':				'rust',
	'cargo.lock':				'rust',
	'gemfile':					'ruby',
	'gemfile.lock':				'ruby',
	'makefile':					'makefile',
	'cmakelists.txt':			'cmake',
	'readme.md':				'readme',
	'license':					'license',
	'licence':					'license',

	// Extensions
	'js':						'javascript',
	'mjs':						'javascript',
	'cjs':						'javascript',
	'jsx':						'react',
	'ts':						'typescript',
	'tsx':						'react_ts',
	'vue':						'vue',
	'svelte':					'svelte',
	'html':						'html',
	'htm':						'html',
	'css':						'css',
	'scss':						'scss',
	'sass':						'sass',
	'less':						'less',
	'json':						'json',
	'jsonc':					'json',
	'json5':					'json',
	'yaml':						'yaml',
	'yml':						'yaml',
	'toml':						'toml',
	'xml':						'xml',
	'svg':						'svg',
	'md':						'markdown',
	'mdx':						'mdx',
	'txt':						'document',
	'pdf':						'pdf',
	'py':						'python',
	'pyw':						'python',
	'ipynb':					'jupyter',
	'php':						'php',
	'rb':						'ruby',
	'erb':						'html',
	'java':						'java',
	'kt':						'kotlin',
	'kts':						'kotlin',
	'scala':					'scala',
	'groovy':					'groovy',
	'gradle':					'gradle',
	'c':						'c',
	'h':						'c',
	'cpp':						'cpp',
	'cc':						'cpp',
	'cxx':						'cpp',
	'hpp':						'cpp',
	'cs':						'csharp',
	'go':						'go',
	'rs':						'rust',
	'swift':					'swift',
	'sh':						'shell',
	'bash':						'shell',
	'zsh':						'shell',
	'fish':						'shell',
	'ps1':						'powershell',
	'bat':						'shell',
	'cmd':						'shell',
	'sql':						'db',
	'sqlite':					'db',
	'graphql':					'graphql',
	'gql':						'graphql',
	'tf':						'terraform',
	'hcl':						'terraform',
	'lua':						'lua',
	'r':						'r',
	'dart':						'dart',
	'elm':						'elm',
	'ex':						'elixir',
	'exs':						'elixir',
	'erl':						'erlang',
	'hrl':						'erlang',
	'hs':						'haskell',
	'clj':						'clojure',
	'cljs':						'clojure',
	'ml':						'ocaml',
	'mli':						'ocaml',
	'astro':					'astro',
	'png':						'image',
	'jpg':						'image',
	'jpeg':						'image',
	'gif':						'image',
	'webp':						'image',
	'ico':						'image',
	'bmp':						'image',
	'tif':						'image',
	'tiff':						'image',
	'mp4':						'video',
	'mov':						'video',
	'avi':						'video',
	'webm':						'video',
	'mp3':						'audio',
	'wav':						'audio',
	'ogg':						'audio',
	'flac':						'audio',
	'zip':						'zip',
	'tar':						'zip',
	'gz':						'zip',
	'rar':						'zip',
	'7z':						'zip',

};

/**
 * Resolves the { light, dark } Uri pair for a given file path.
 * Icons are sourced from the bundled icons/ folder.
 * Falls back to icons/file.svg for unrecognised file types.
 */
function getMaterialIconUri( extensionPath, filePath ) {

	var iconsDir, baseName, ext, iconName, darkPath, lightPath;

	iconsDir	= path.join( extensionPath, 'icons' );
	baseName	= path.basename( filePath ).toLowerCase();
	ext			= path.extname( filePath ).replace( /^\./, '' ).toLowerCase();
	iconName	= EXTENSION_ICON_MAP[ baseName ] || EXTENSION_ICON_MAP[ ext ] || 'file';
	darkPath	= path.join( iconsDir, iconName + '.svg' );
	lightPath	= path.join( iconsDir, iconName + '_light.svg' );

	if ( ! fs.existsSync( darkPath ) ) {
		darkPath	= path.join( iconsDir, 'file.svg' );
		lightPath	= path.join( iconsDir, 'file.svg' );
	}

	return {
		dark:	vscode.Uri.file( darkPath ),
		light:	vscode.Uri.file( fs.existsSync( lightPath ) ? lightPath : darkPath )
	};

}

/**
 * Returns the iconPath value for a quick pick item based on the user's
 * icon setting: a Material SVG pair, a codicon, or undefined (no icon).
 */
function getIconPath( extensionPath, filePath, iconSetting ) {

	if ( iconSetting === 'material' ) {
		return getMaterialIconUri( extensionPath, filePath );
	}

	if ( iconSetting === 'codicon' ) {
		return new vscode.ThemeIcon( 'file' );
	}

	return undefined;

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
	history		= pruneMissingFilesFromHistory( context, history );
	maxItems		= vscode.workspace.getConfiguration( 'recentFilesAll' ).get( 'maxItems' );
	maxItems 	= parseInt( maxItems, 10 );
	if ( isNaN( maxItems ) || maxItems < 1 ) { maxItems = maxItemsDefault; }

	/**
	 * Remove existing entry (case-insensitive on Windows)
	 */
	history = history.filter( function( item ) {
		return item.path.toLowerCase() !== realPath.toLowerCase();
	} );

	history.unshift( {
		path:			realPath,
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

			var iconPath = getIconPath( context.extensionPath, item.path, iconSetting );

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
