// Claude host: the bundled Fundraise panel (app/web/panel-host.js) in Claude's side panel. Claude opens it full screen
// from the resource's preferredDisplayMode and refuses a display-mode request made without a click, so the view makes none.
import {startPanel} from './panel-host.js'

startPanel({assistant: 'Claude', displayModes: ['inline', 'fullscreen']})
