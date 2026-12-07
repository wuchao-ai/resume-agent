import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as esbuild from "esbuild";
import { TRACKS, TRACK_CONFIGS, apiUrl, parseTrack, promptsForTrack } from "../src/tracks.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function loadProfileComponent() {
  const result = await esbuild.build({
    entryPoints: [path.resolve(__dirname, "../src/Profile.tsx")],
    bundle: true,
    platform: "node",
    format: "esm",
    jsx: "automatic",
    external: ["react", "react-dom"],
    write: false,
  });
  const tmpFile = path.join(__dirname, `.tmp-profile-ssr-${process.pid}.mjs`);
  fs.writeFileSync(tmpFile, result.outputFiles[0].text);
  try {
    const mod = await import(pathToFileURL(tmpFile).href);
    return mod.Profile;
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

test("parseTrack 支持无尾斜杠、尾斜杠与默认全栈路径", () => {
  assert.equal(parseTrack("/resume/"), "fullstack");
  assert.equal(parseTrack("/resume"), "fullstack");
  assert.equal(parseTrack("/resume/fullstack"), "fullstack");
  assert.equal(parseTrack("/resume/fullstack/"), "fullstack");
  assert.equal(parseTrack("/resume/app"), "app");
  assert.equal(parseTrack("/resume/app/"), "app");
  assert.equal(parseTrack("/resume/frontend"), "frontend");
  assert.equal(parseTrack("/resume/frontend/"), "frontend");
  assert.equal(parseTrack("/resume/java"), "java");
  assert.equal(parseTrack("/resume/java/"), "java");
  assert.equal(parseTrack("/"), "fullstack");
});

test("apiUrl 固定解析到同源 api 根路径不受子路径尾斜杠影响", () => {
  assert.equal(apiUrl("session", "/resume/"), "/resume/api/session");
  assert.equal(apiUrl("session", "/resume/app"), "/resume/api/session");
  assert.equal(apiUrl("chat", "/resume/app/"), "/resume/api/chat");
  assert.equal(apiUrl("author/stats?a=1", "/resume/java/"), "/resume/api/author/stats?a=1");
  assert.equal(apiUrl("session", "/"), "/api/session");
});

test("四视角双语配置完整且包含差异化布局、微信 wuchao440 及零虚高数字", async () => {
  const Profile = await loadProfileComponent();
  const heroClasses = {
    fullstack: "fs-hero",
    app: "app-hero",
    frontend: "fe-hero",
    java: "java-hero",
  };
  for (const track of TRACKS) {
    const cfg = TRACK_CONFIGS[track];
    assert.ok(cfg.pageTitle[0] && cfg.pageTitle[1]);
    assert.ok(cfg.brandSub[0] && cfg.brandSub[1]);
    assert.ok(cfg.role[0] && cfg.role[1]);
    assert.equal(cfg.follow[0].length, 3);
    assert.equal(cfg.follow[1].length, 3);
    for (const en of [false, true]) {
      const html = renderToStaticMarkup(
        createElement(Profile, { en, track, onQuestion: () => {} }),
      );
      assert.ok(html.includes(heroClasses[track]), `${track} missing ${heroClasses[track]}`);
      assert.ok(html.includes("wuchao440"), `${track} missing WeChat wuchao440`);
      assert.ok(html.includes("wcc_chao@163.com"), `${track} missing email`);
      assert.ok(html.includes("136 7135 3491"), `${track} missing phone`);
      assert.equal(
        /92%|99\.6%|99\.7%|99\.98%|780ms|300\s*万/.test(html),
        false,
        `${track} contains fabricated metrics`,
      );
    }
  }
});

test("promptsForTrack 在默认视角保持原序并在专项视角置前相关题目", () => {
  const sample = [
    ["质量 AI 平台如何执行任务？", "How does quality AI execute tasks?"],
    ["LiveKit 音视频如何防止串房？", "How does LiveKit prevent room cross-talk?"],
    ["北汽多数据源为什么用双端队列？", "Why does BQMS datasource use a deque?"],
    ["Vue 3 设计器如何做脚本响应式绑定？", "How does Vue 3 editor bind script state?"],
  ];
  assert.deepEqual(promptsForTrack("fullstack", sample), sample);
  assert.equal(promptsForTrack("app", sample)[0][0], sample[1][0]);
  assert.equal(promptsForTrack("java", sample)[0][0], sample[2][0]);
  assert.equal(promptsForTrack("frontend", sample)[0][0], sample[3][0]);
});
