import { crearApp } from './app.ts'
import { cargarConfig, type Config } from './shared/config.ts'

let config: Config
try {
  config = cargarConfig()
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}

crearApp().listen(config.PORT, () => {
  console.log(`Equitrak API escuchando en http://localhost:${config.PORT}`)
})
