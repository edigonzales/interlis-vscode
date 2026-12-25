const {test}=require('node:test');const assert=require('node:assert/strict');const {spawn}=require('node:child_process');const fs=require('node:fs');const {pathToFileURL}=require('node:url');const path=require('node:path');
const {resolveLaunchPlan}=require('../build/launch.cjs');
test('packaged Java distribution initializes, diagnoses real fixture and shuts down over clean stdio', {timeout:30000},async()=>{
 const plan=await resolveLaunchPlan(process.env.INTERLIS_TEST_EXTENSION_ROOT||process.cwd(),process.env.INTERLIS_JAVA||'',!process.env.INTERLIS_TEST_EXTENSION_ROOT);
 const temporary=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ili-wire-'));
 const tls=process.env.INTERLIS_TEST_HTTPS==='1'?{key:fs.readFileSync(path.resolve('test/fixtures/https/localhost-key.pem')),cert:fs.readFileSync(path.resolve('test/fixtures/https/localhost-cert.pem'))}:undefined;
 const repository=await require('../scripts/gui-repository.cjs').start(temporary,tls);
 const trust=process.env.INTERLIS_TEST_TRUSTSTORE;
 if(tls&&!path.isAbsolute(trust||''))throw Error('HTTPS protocol test requires an explicit test truststore');
 const args=tls?['-Djavax.net.ssl.trustStore='+trust,'-Djavax.net.ssl.trustStorePassword=interlis-test',...plan.args]:plan.args;
 const child=spawn(plan.java,args,{shell:false,stdio:'pipe'});
 const pending=new Map();const notifications=[];let buffer=Buffer.alloc(0),nextId=0,protocolError;let stderr='';child.stderr.on('data',x=>stderr+=x);
 child.stdout.on('data',data=>{try{buffer=Buffer.concat([buffer,data]);while(true){const split=buffer.indexOf('\r\n\r\n');if(split<0)return;const header=buffer.subarray(0,split).toString('ascii');assert.match(header,/^Content-Length: \d+(?:\r\n[^\r\n]+)*$/);const size=Number(header.match(/Content-Length: (\d+)/)[1]);if(buffer.length<split+4+size)return;const msg=JSON.parse(buffer.subarray(split+4,split+4+size));buffer=buffer.subarray(split+4+size);if(msg.id!==undefined)pending.get(msg.id)?.(msg);else notifications.push(msg);}}catch(e){protocolError=e;child.kill();}});
 function send(method,params,id){const body=JSON.stringify({jsonrpc:'2.0',method,params,...(id===undefined?{}:{id})});child.stdin.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);}
 const request=(method,params)=>new Promise((resolve,reject)=>{const id=++nextId;const timeout=setTimeout(()=>reject(new Error(`Timeout: ${method}; ${stderr}`)),10000);pending.set(id,msg=>{clearTimeout(timeout);pending.delete(id);if(msg.error)reject(new Error(JSON.stringify(msg.error)));else resolve(msg.result)});send(method,params,id);});
 try{
  const result=await request('initialize',{processId:process.pid,rootUri:null,capabilities:{workspace:{workspaceEdit:{documentChanges:true}},experimental:{interlis:{editorAssist:true}}},initializationOptions:{repositories:[repository.base],cacheDirectory:path.join(temporary,'cache')}});assert.equal(result.capabilities.positionEncoding,'utf-16');assert.equal(result.serverInfo.name,'interlis-language-server');assert.match(result.serverInfo.version,/^\d+\.\d+\.\d+-SNAPSHOT\+[0-9a-f]{40}$/);assert.equal(result.capabilities.experimental.interlis.protocolVersion,1);assert.equal(result.capabilities.experimental.interlis.sourceContent,true);assert.equal(result.capabilities.experimental.interlis.compile,true);send('initialized',{});
  const uri=pathToFileURL(path.resolve('test/fixtures/editor-basic/Example.ili')).href;send('textDocument/didOpen',{textDocument:{uri,languageId:'interlis',version:1,text:fs.readFileSync('test/fixtures/editor-basic/Example.ili','utf8')}});
  const compiled=await request('interlis/compile',{mode:'workspace'});assert.equal(compiled.outcome,'succeeded');
  const definition=await request('textDocument/definition',{textDocument:{uri},position:{line:7,character:17}});assert.ok(JSON.stringify(definition).includes('"line":4'),JSON.stringify(definition));
  const current=await request('interlis/compile',{mode:'current',textDocument:{uri,version:1}});assert.equal(current.outcome,'succeeded');
  assert.equal(result.capabilities.experimental.interlis.diagramProtocolVersion,1);assert.equal(result.capabilities.experimental.interlis.diagramDocumentVersion,'1.0');
  const diagram=await request('interlis/diagram',{protocolVersion:1,requestId:'packaged-diagram',textDocument:{uri,version:1},options:{schemaVersion:'1.0'}});
  assert.equal(diagram.protocolVersion,1);assert.equal(diagram.serverInstanceId,result.capabilities.experimental.interlis.serverInstanceId);assert.equal(diagram.rootUri,uri);assert.equal(diagram.documentVersion,1);assert.equal(typeof diagram.document,'object');require('../build/diagram/adapter.cjs').adapt(diagram.document);assert.equal(diagram.document.snapshotId,diagram.snapshotId);assert.equal(diagram.document.completeness,'COMPLETE');assert.ok(diagram.document.nodes.length);
  const declaration=diagram.document.nodes.find(node=>node.label==='Building');assert.ok(declaration,JSON.stringify(diagram.document.nodes));
  const location=await request('interlis/diagramNavigate',{protocolVersion:1,serverInstanceId:diagram.serverInstanceId,diagramId:diagram.diagramId,snapshotId:diagram.snapshotId,textDocument:{uri,version:1},elementId:declaration.id});assert.equal(location.uri,uri);assert.equal(location.readonly,false);
  const {diagramProjectionRequest}=require('../build/diagram-options.cjs');
  const focused=await request('interlis/diagram',{protocolVersion:1,requestId:'packaged-neighbourhood',textDocument:{uri,version:1},...diagramProjectionRequest({association:'ENTITY',symbolIds:[declaration.symbol.symbol],depth:1,snapshotId:diagram.snapshotId})});assert.match(focused.document.optionsFingerprint,/scope=NEIGHBOURHOOD/);assert.match(focused.document.optionsFingerprint,/depth=1/);
  const fromEmpty=await request('interlis/diagram',{protocolVersion:1,requestId:'packaged-clear-focus',textDocument:{uri,version:1},...diagramProjectionRequest({association:'ENTITY',symbolIds:[],depth:2,snapshotId:focused.snapshotId})});assert.match(fromEmpty.document.optionsFingerprint,/scope=WITH_DEPENDENCIES/);assert.ok(!fromEmpty.document.optionsFingerprint.includes('depth='));assert.equal(fromEmpty.document.completeness,'COMPLETE');
  assert.equal(result.capabilities.experimental.interlis.diagramSelection,true);const selectionRequest={protocolVersion:1,serverInstanceId:fromEmpty.serverInstanceId,diagramId:fromEmpty.diagramId,snapshotId:fromEmpty.snapshotId,textDocument:{uri,version:1},sourceDocument:{uri,version:1},position:location.range.start};const selected=await request('interlis/diagramSelect',selectionRequest);assert.equal(selected.snapshotId,fromEmpty.snapshotId);assert.ok(selected.elementIds.includes(fromEmpty.document.nodes.find(n=>n.label==='Building').id));await assert.rejects(request('interlis/diagramSelect',{...selectionRequest,sourceDocument:{uri,version:2}}),/-32801|modified|version/i);
  const typesPath=path.join(temporary,'DiagramTypes.ili'),typesUri=pathToFileURL(typesPath).href;
  const typesSource=`INTERLIS 2.4;
MODEL DiagramTypes AT "x" VERSION "1" =
  DOMAIN Identifier = TEXT*20;
  DOMAIN State = (first, second);
  DOMAIN Alias EXTENDS State = MANDATORY;
  TOPIC Data = OID AS INTERLIS.UUIDOID;
    STRUCTURE Address = street : TEXT*100; END Address;
    CLASS Target = END Target;
    CLASS Person =
      identifier : Identifier;
      address : Address;
      homepage : INTERLIS.URI;
      created : INTERLIS.XMLDate;
      reference : REFERENCE TO Target;
    END Person;
    CLASS Child EXTENDS Person = END Child;
    ASSOCIATION Link =
      sourceRole -- {1} Person;
      targetRole -- {0..*} Target;
    END Link;
  END Data;
END DiagramTypes.`;
  fs.writeFileSync(typesPath,typesSource);
  const typesTextDocument={uri:typesUri,version:1};
  send('textDocument/didOpen',{textDocument:{...typesTextDocument,languageId:'interlis',text:typesSource}});
  assert.equal((await request('interlis/compile',{mode:'current',textDocument:typesTextDocument})).outcome,'succeeded');
  const {document:types}=await request('interlis/diagram',{protocolVersion:1,requestId:'packaged-diagram-types',
    textDocument:typesTextDocument,options:{schemaVersion:'1.0'}});
  const {adapt,DiagramFilterController}=require('../build/diagram/adapter.cjs');
  const full=adapt(types).document;
  assert.equal(full.completeness,'COMPLETE');
  assert.deepEqual(full.notices,[]);
  assert.ok(!full.nodes.some(n=>n.kind==='EXTERNAL_REFERENCE'||n.canonicalName.startsWith('INTERLIS.')));
  assert.ok(!full.containers.some(c=>c.label==='External'));
  assert.deepEqual(full.nodes.filter(n=>['DOMAIN','STRUCTURE'].includes(n.kind)).map(n=>n.label).sort(),['Address','Alias','Identifier','State']);
  assert.equal(full.nodes.find(n=>n.label==='State').declaredTypeKind,'ENUMERATION');
  assert.equal(full.nodes.find(n=>n.label==='Alias').declaredTypeKind,'DOMAIN_REFERENCE');
  const filters=new DiagramFilterController();
  const currentView=()=>adapt(filters.visible(full)).document;
  const defaultView=currentView(),person=defaultView.nodes.find(n=>n.label==='Person');
  assert.deepEqual(Object.fromEntries(person.compartments.find(c=>c.kind==='ATTRIBUTES').members.map(m=>[m.label,m.typeLabel])),
    {identifier:'Identifier',address:'Address',homepage:'URI',created:'XMLDate',reference:'REFERENCE'});
  assert.deepEqual([...new Set(defaultView.edges.map(e=>e.kind))].sort(),['ASSOCIATION_ROLE','INHERITANCE','REFERENCE']);
  for(const [kind,targets] of [['DOMAIN_USE',['Identifier','State']],['STRUCTURE_COMPOSITION',['Address']]]){
    const matching=full.edges.filter(e=>e.kind===kind);
    assert.deepEqual([...new Set(matching.map(e=>full.nodes.find(n=>n.id===e.target.elementId).label))].sort(),targets);
    filters.set('edges.'+kind,true);
    const view=currentView();
    assert.deepEqual(view.edges.map(e=>e.id).sort(),[...defaultView.edges,...matching].map(e=>e.id).sort());
    assert.deepEqual(view.nodes.find(n=>n.id===person.id).compartments,person.compartments);
    filters.set('edges.'+kind,false);
  }
  assert.deepEqual(currentView(),defaultView);
  send('textDocument/didClose',{textDocument:{uri:typesUri}});
  assert.equal(result.capabilities.experimental.interlis.documentation,true);
  for(const format of ['MARKDOWN','HTML','DOCX','MERMAID','PLANTUML','GRAPHML']) {
    const exported=await request('interlis/export',{protocolVersion:1,textDocument:{uri,version:1},format,options:{language:'DE',inheritance:'INLINE',headers:{catalog:'Paketkatalog'}}});
    assert.equal(exported.sourceSnapshot.rootUri,uri);assert.equal(exported.sourceSnapshot.documentVersion,1);assert.equal(exported.sourceSnapshot.serverInstanceId,result.capabilities.experimental.interlis.serverInstanceId);assert.equal(exported.encoding,format==='DOCX'?'base64':'utf8');assert.ok(exported.content.length>20);if(['MARKDOWN','HTML'].includes(format))assert.ok(exported.content.includes('Paketkatalog'));if(format==='DOCX')assert.equal(Buffer.from(exported.content,'base64').subarray(0,2).toString(),'PK');if(format==='GRAPHML')assert.match(exported.content,/<graphml/);
  }
  await assert.rejects(request('interlis/export',{protocolVersion:1,textDocument:{uri,version:0},format:'HTML'}),/-32801|modified|version/i);
  const assistUri='untitled:Assist.ili',assistText='INTERLIS 2.4;\nMODEL Assist AT "x" VERSION "1"=\nCLASS C=\n';send('textDocument/didOpen',{textDocument:{uri:assistUri,languageId:'interlis',version:1,text:assistText}});
  assert.equal(result.capabilities.experimental.interlis.editorAssist,true);assert.ok(result.capabilities.documentOnTypeFormattingProvider==null);const assistParams={protocolVersion:1,textDocument:{uri:assistUri,version:1},position:{line:3,character:0},options:{tabSize:2,insertSpaces:true}};const closePlan=await request('interlis/editorAssist',assistParams);assert.equal(closePlan.edits.length,1);assert.match(closePlan.edits[0].newText,/END C;/);assert.deepEqual(closePlan.caret,{line:3,character:2});await assert.rejects(request('interlis/editorAssist',{...assistParams,textDocument:{uri:assistUri,version:0}}),/-32801|modified|version/i);send('textDocument/didClose',{textDocument:{uri:assistUri}});
  const catalogUri=pathToFileURL(path.resolve('test/fixtures/authoring/Catalog.ili')).href;send('textDocument/didOpen',{textDocument:{uri:catalogUri,languageId:'interlis',version:1,text:fs.readFileSync('test/fixtures/authoring/Catalog.ili','utf8')}});const catalog=await request('interlis/export',{protocolVersion:1,textDocument:{uri:catalogUri,version:1},format:'HTML',options:{language:'FR'}});assert.ok(catalog.content.includes('Catalog.Data.Child'));assert.ok(catalog.content.includes('BAG {0..*} OF Catalog.Data.Detail'));assert.ok(catalog.content.includes('INTERLIS.XMLDate'));assert.ok(catalog.content.includes('&lt;script&gt;'));send('textDocument/didClose',{textDocument:{uri:catalogUri}});
  const fixUri='untitled:WireFix.ili',fixText='INTERLIS 2.4;MODEL WireFix AT "x" VERSION "1"=CLASS C=END Wrong;END WireFix.';send('textDocument/didOpen',{textDocument:{uri:fixUri,languageId:'interlis',version:1,text:fixText}});const fixes=await request('textDocument/codeAction',{textDocument:{uri:fixUri},range:{start:{line:0,character:0},end:{line:0,character:fixText.length}},context:{diagnostics:[],only:['quickfix']}});assert.equal(fixes.length,1);assert.equal(fixes[0].kind,'quickfix');assert.equal(fixes[0].edit.documentChanges[0].textDocument.version,1);assert.ok(fixes[0].edit.changes==null);assert.equal(fixes[0].edit.documentChanges[0].edits[0].newText,'C');assert.equal(fixes[0].edit.documentChanges[0].edits[0].range.start.character,fixText.indexOf('Wrong'));send('textDocument/didClose',{textDocument:{uri:fixUri}});
  const external=pathToFileURL(path.resolve('test/fixtures/workspace-imports/External.ili')).href;
  send('textDocument/didOpen',{textDocument:{uri:external,languageId:'interlis',version:2,text:fs.readFileSync('test/fixtures/workspace-imports/External.ili','utf8')}});
  const targets=await request('textDocument/definition',{textDocument:{uri:external},position:{line:5,character:32}});assert.ok(targets.length);
  const handle=targets[0].uri;assert.match(handle,/^interlis-source:/);
  const revision=new URL(handle).search.slice(1);const source=await request('interlis/source',{handle,expectedRevision:revision});
  const fixture=JSON.parse(fs.readFileSync(path.join(temporary,'repository-fixtures.json')));assert.equal(source.text,fixture.sources['RemoteMiddle.ili']);assert.equal(source.readonly,true);assert.equal(source.sourceRevision,revision);
  await assert.rejects(request('interlis/source',{handle:repository.base+'RemoteMiddle.ili',expectedRevision:revision}),/unknown readonly/);
  await request('shutdown',null);send('exit',null);child.stdin.end();const code=await new Promise(resolve=>child.once('exit',resolve));assert.equal(code,0,stderr);if(protocolError)throw protocolError;assert.equal(buffer.length,0);assert.ok(notifications.some(n=>n.method==='textDocument/publishDiagnostics'));assert.ok(notifications.some(n=>n.method==='interlis/analysisReady'&&n.params.serverInstanceId===diagram.serverInstanceId));console.log(JSON.stringify({pid:child.pid,exit:code}));
 }finally{if(child.exitCode===null)child.kill();await repository.close();fs.rmSync(temporary,{recursive:true,force:true});}
});
