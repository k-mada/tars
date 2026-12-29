import { test } from "node:test";
import assert from "node:assert/strict";
import { protectedWrites } from "../hooks/lib/git-guard.mjs";

const branches = { "/repo": "main", "/unborn": "main" };
const ctx = (cwd = "/repo") => ({
  cwd,
  currentBranch: (dir) => (dir in branches ? branches[dir] : "feat/x"),
  hasCommits: (dir) => dir !== "/unborn",
});

const blocked = (cmd, cwd) => protectedWrites(cmd, ctx(cwd)).length > 0;

test("commit on main is blocked", () => {
  assert.equal(blocked('git commit -m "x"'), true);
  assert.equal(blocked("git commit --amend --no-edit"), true);
});

test("commit on a feature branch is allowed", () => {
  assert.equal(blocked('git commit -m "x"', "/feature"), false);
});

test("the first commit of an empty repo is allowed", () => {
  assert.equal(blocked('git commit -m "init"', "/unborn"), false);
});

test("bare push from main is blocked, from a feature branch allowed", () => {
  assert.equal(blocked("git push"), true);
  assert.equal(blocked("git push -u origin", "/repo"), true);
  assert.equal(blocked("git push -u origin feat/x", "/feature"), false);
});

test("an explicit refspec decides, not the current branch", () => {
  assert.equal(blocked("git push origin feat/x"), false);
  assert.equal(blocked("git push origin main", "/feature"), true);
  assert.equal(blocked("git push origin HEAD:main", "/feature"), true);
  assert.equal(blocked("git push origin +feat/x:refs/heads/master", "/feature"), true);
  assert.equal(blocked("git push origin --delete main", "/feature"), true);
  assert.equal(blocked("git push origin HEAD", "/repo"), true);
});

test("push --all and --mirror are blocked", () => {
  assert.equal(blocked("git push --all origin", "/feature"), true);
  assert.equal(blocked("git push --mirror", "/feature"), true);
});

test("tags are not branches", () => {
  assert.equal(blocked("git push --tags", "/feature"), false);
  assert.equal(blocked("git push origin v1.0", "/feature"), false);
});

test("git -C and cd change the directory that is checked", () => {
  assert.equal(blocked('git -C /repo commit -m "x"', "/feature"), true);
  assert.equal(blocked('cd /feature && git commit -m "x"', "/repo"), false);
  assert.equal(blocked('cd /repo && git commit -m "x"', "/feature"), true);
});

test("every segment of a compound command is checked", () => {
  assert.equal(blocked('git add -A && git commit -m "x" && git push', "/repo"), true);
  assert.equal(blocked("git status; git log | head", "/repo"), false);
});

test("lookalikes are not git writes", () => {
  assert.equal(blocked("bd dolt push"), false);
  assert.equal(blocked('echo "git commit"'), false);
  assert.equal(blocked("git commit-tree abc"), false);
  assert.equal(blocked("git log --grep=commit"), false);
});

test("wrappers and subshells do not hide a git write", () => {
  assert.equal(blocked('bash -c "git commit -m x"'), true);
  assert.equal(blocked("sh -c 'cd /repo && git push'", "/feature"), true);
  assert.equal(blocked("(git commit -m x)"), true);
  assert.equal(blocked("command git commit -m x"), true);
  assert.equal(blocked("/usr/bin/git commit -m x"), true);
  assert.equal(blocked("env GIT_TRACE=1 git push origin main", "/feature"), true);
  assert.equal(blocked("sudo -u me git push"), true);
  assert.equal(blocked("sudo -n git commit -m x"), true);
  assert.equal(blocked("nice -n 10 git commit -m x"), true);
  assert.equal(blocked('bash -c "git status"'), false);
});

test("redirections are not refspecs", () => {
  assert.equal(blocked("git push origin 2>&1"), true);
  assert.equal(blocked("git push origin > /dev/null"), true);
  assert.equal(blocked("git push origin >/dev/null 2>&1 && echo ok"), true);
  assert.equal(blocked("git push origin feat/x 2>&1", "/feature"), false);
});

test("a heredoc body does not swallow the commands after it", () => {
  assert.equal(blocked("cat > /tmp/m <<EOF\nIt's fine\nEOF\ngit push origin main", "/feature"), true);
  assert.equal(blocked("cat <<'EOF' > /tmp/m\ngit commit -m x\nEOF", "/repo"), false);
  assert.equal(blocked("git commit -F - <<-EOF\n\tIt's fine\n\tEOF", "/repo"), true);
});

test("an unparseable git write fails closed", () => {
  assert.equal(blocked("echo 'oops && git push origin main", "/feature"), true);
  assert.equal(blocked("echo 'unterminated", "/repo"), false);
});

test("the branch is looked up once per directory", () => {
  let calls = 0;
  const counting = { ...ctx(), currentBranch: () => (calls++, "main") };
  protectedWrites('git commit -m x && git push', counting);
  assert.equal(calls, 1);
});

test("the reason names the branch and the fix", () => {
  const [hit] = protectedWrites('git commit -m "x"', ctx());
  assert.match(hit, /main/);
});
