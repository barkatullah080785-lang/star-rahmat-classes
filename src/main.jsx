
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { CapacitorUpdater } from '@capgo/capacitor-updater'
import './index.css'
import App from './App.jsx'

// Notify Capgo when the native app starts successfully.
// Must run immediately, before network requests.
if (Capacitor.isNativePlatform()) {
  CapacitorUpdater.notifyAppReady()
    .then(() => {
      console.log('Capgo: App ready')
    })
    .catch((error) => {
      console.error('Capgo notifyAppReady error:', error)
    })
}

// Register PWA Service Worker for website
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then((registration) => {
        console.log('PWA Service Worker registered:', registration.scope)
      })
      .catch((error) => {
        console.error('PWA registration failed:', error)
      })
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
