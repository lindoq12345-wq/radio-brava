import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";

const model = JSON.parse(await readFile(new URL("../alexa-skill/interactionModels/custom/pt-BR.json", import.meta.url), "utf8"));
const routeSource = await readFile(new URL("../app/api/alexa/route.ts", import.meta.url), "utf8");
const mocks = `
const SkillRequestSignatureVerifier = class { async verify(_body, headers) {
  if (headers["x-test-signature"] !== "valid") throw new Error("invalid signature");
} };
const NextResponse = { json: (json, {status=200} = {}) => ({json,status}) };
const rbFetch = async () => [
  { url: "https://radio.example:20010/stream", name: "Porta não-443" },
  { url: "https://radio.example/stream", name: "Popular compatível", stationuuid: "favorite" },
];
`;
const src = stripTypeScriptTypes(routeSource.replace(/^import .*;\r?\n/gm, ""), { mode: "transform" });
const { POST } = await import(`data:text/javascript;base64,${Buffer.from(mocks + src).toString("base64")}`);

async function request(type, intent, { name, token, signature = "valid", appId = "skill-test" } = {}) {
  const previous = process.env.ALEXA_SKILL_ID;
  process.env.ALEXA_SKILL_ID = "skill-test";
  try {
    return await POST(new Request("https://radio.example/api/alexa", {
      method: "POST",
      headers: { "x-test-signature": signature },
      body: JSON.stringify({
        request: { type, timestamp: new Date().toISOString(),
          intent: intent ? { name: intent, slots: { stationName: { value: name } } } : undefined },
        context: { System: { application: { applicationId: appId } },
          AudioPlayer: { token, offsetInMilliseconds: 55000 } },
      }),
    }));
  } finally {
    if (previous === undefined) delete process.env.ALEXA_SKILL_ID;
    else process.env.ALEXA_SKILL_ID = previous;
  }
}
const directive = (r) => r.json.response.directives[0];

test("a skill apresenta opções sem iniciar uma rádio não solicitada", async () => {
  const launch = await request("LaunchRequest");
  assert.equal(launch.json.response.shouldEndSession, false);
  assert.match(launch.json.response.outputSpeech.text, /esporte de Goiás/);
});

test("a frase de Goiás e o nome da emissora usam a mesma fonte oficial na porta 443", async () => {
  const modelIntent = model.interactionModel.languageModel.intents.find((intent) => intent.name === "PlayGoiasSportsIntent");
  assert.ok(modelIntent.samples.includes("tocar esporte de Goiás"));
  for (const [intent, name] of [["PlayGoiasSportsIntent"], ["PlayStationIntent", "Rádio Bandeirantes Goiânia 98,7"]]) {
    const play = directive(await request("IntentRequest", intent, { name }));
    assert.equal(play.type, "AudioPlayer.Play");
    assert.equal(play.audioItem.stream.url, "https://casthttps.suaradionanet.net/13633/stream");
  }
});

test("pausa, retoma na borda do sinal ao vivo e mantém a busca por rádio popular", async () => {
  assert.equal(directive(await request("IntentRequest", "AMAZON.PauseIntent")).type, "AudioPlayer.Stop");
  const resume = directive(await request("IntentRequest", "AMAZON.ResumeIntent", { token: "brava-live-bandeirantes-go" }));
  assert.equal(resume.audioItem.stream.offsetInMilliseconds, 0);
  const popular = directive(await request("IntentRequest", "PlayPopularIntent"));
  assert.equal(popular.audioItem.stream.url, "https://radio.example/stream");
});

test("não aceita assinatura inválida nem ID de outra skill", async () => {
  assert.equal((await request("IntentRequest", "PlayGoiasSportsIntent", { signature: "bad" })).status, 400);
  assert.equal((await request("IntentRequest", "PlayGoiasSportsIntent", { appId: "wrong" })).status, 400);
});
