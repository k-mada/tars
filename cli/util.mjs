export { git, importTarget, readIfExists, run, runAsync, TARS_ROOT } from "../hooks/lib/exec.mjs";
import { git } from "../hooks/lib/exec.mjs";

export const isTracked = (dir, path) => git(dir, ["ls-files", "--error-unmatch", path]) !== null;
