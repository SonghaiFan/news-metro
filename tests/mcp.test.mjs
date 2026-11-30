import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

test('MCP starts without a UI, discovers tools and executes shared validation', {timeout:15000}, async()=>{
  const client=new Client({name:'news-map-test',version:'1.0.0'});
  const transport=new StdioClientTransport({command:process.execPath,args:['--import','./scripts/alias-hook.mjs','scripts/news-map-mcp.mjs'],cwd:process.cwd(),stderr:'pipe'});
  try {
    await client.connect(transport);
    const {tools}=await client.listTools();
    assert.equal(tools.length,11);
    const result=await client.callTool({name:'news_capabilities',arguments:{}});
    assert.equal(result.isError,undefined);
    const capabilities=JSON.parse(result.content[0].text);
    assert.equal(capabilities.schemaVersion,4);
    assert.equal(capabilities.composition.independentFrames,false);
    assert.ok(capabilities.frameScopes.includes("semantic_positive"));
    assert.deepEqual(capabilities.routeFinders.map(f=>f.id),['article_order','chronological','coverage_path']);
    const invalid=await client.callTool({name:'news_validate_schema',arguments:{plan:{}}});
    assert.equal(invalid.isError,true);
  } finally {await client.close();}
});
