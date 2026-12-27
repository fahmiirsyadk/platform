import { publishCatalog } from "../src/index.ts"
import { seed } from "../src/seed/index.ts"

publishCatalog({ version: 1, data: seed })
