import { sight } from './sight'
import { records } from './records'
import { touch } from './touch'
import { challenges } from './challenges'

export const core = [...sight, ...records, ...touch]
export const tasks = [...core, ...challenges]
export { challenges }
