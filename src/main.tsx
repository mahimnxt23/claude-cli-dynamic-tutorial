import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import '@fontsource/cormorant-garamond/latin-500.css'
import { App } from './App'
import './styles/base.css'
import './styles/controls.css'
import './styles/terminal.css'
import './styles/bench.css'
import './styles/home.css'
import './styles/journey.css'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
