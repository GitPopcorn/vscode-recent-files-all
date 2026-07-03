var vscode				= require( 'vscode' );
var fs					= require( 'fs' );
var path				= require( 'path' );

var EXTENSION_ICON_MAP = {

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

function getIconPath( extensionPath, filePath, iconSetting ) {

	if ( iconSetting === 'material' ) {
		return getMaterialIconUri( extensionPath, filePath );
	}

	if ( iconSetting === 'codicon' ) {
		return new vscode.ThemeIcon( 'file' );
	}

	return undefined;

}

module.exports = {
	getIconPath
};
