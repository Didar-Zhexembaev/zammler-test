import { createApp } from 'vue'
import '@fontsource-variable/golos-text'
import 'vue-sonner/style.css'
import './style.css'
import App from './App.vue'
import { router } from './router.ts'

createApp(App).use(router).mount('#app')
