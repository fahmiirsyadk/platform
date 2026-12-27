import { publishCatalog } from "@rent/catalog"
import { seed } from "@rent/catalog/seed"

publishCatalog({ version: 1, data: seed })
