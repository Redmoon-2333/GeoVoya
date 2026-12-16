import path from 'node:path'
import { fileURLToPath } from 'node:url'

const platform = fileURLToPath(new URL('../../', import.meta.url))
export const testDataDir = (webPort: number) => path.join(platform, '.runtime', 'e2e-auth-' + webPort)

export function testBackend(apiPort: number, webPort: number) {
  const python = process.env.GEOVR_TEST_PYTHON
  const runner = python ? '"' + python + '" -m uvicorn' : 'uv run uvicorn'
  return {
    command: runner + ' app.main:app --host 127.0.0.1 --port ' + apiPort,
    cwd: path.join(platform, 'backend'),
    env: { GEOVR_DATA_DIR: testDataDir(webPort), GEOVR_INTERNAL_TEST_ACCOUNT:'1', GEOVR_AI_API_KEY:'', GEOVR_AI_API_KEY_FILE:'' },
    url: 'http://127.0.0.1:' + apiPort + '/api/v1/health',
    reuseExistingServer:false, timeout:30000,
  }
}
