// ChatGPT host: the bundled Fundraise panel (app/web/panel-host.js) in ChatGPT. ChatGPT shows a view inline first, so the
// panel asks for full screen once after its first render; files are saved through the host (downloadFile) when it can.
import {startPanel} from './panel-host.js'

startPanel({assistant: 'ChatGPT', displayModes: ['fullscreen'], fullscreenOnce: true, download: true})
