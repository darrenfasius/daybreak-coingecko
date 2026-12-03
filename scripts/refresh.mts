import { refreshCaches } from "../src/lib/refresh";

const result = await refreshCaches();
console.log(JSON.stringify(result, null, 2));
const failed = Object.values(result.views).filter((v) => !v.ok).length;
process.exit(failed ? 1 : 0);
