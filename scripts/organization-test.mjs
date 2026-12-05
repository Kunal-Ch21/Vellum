import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {chooseOption} from './test-helpers.mjs';
const browser=await chromium.launch({args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:1512,height:1000},serviceWorkers:'block'});
const page=await context.newPage();
const errors=[],nativeDialogs=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('dialog',async dialog=>{nativeDialogs.push(dialog.message());await dialog.dismiss();});
const base=process.env.VELLUM_TEST_URL||'http://localhost:3001';
const folder=id=>page.locator(`.folders [data-folder-id="${id}"]`);
const branch=id=>folder(id).locator('..');
const row=id=>page.locator(`.folders [data-note-id="${id}"]`);
async function folderMenu(id,label){await folder(id).click({button:'right'});await page.getByRole('menuitem',{name:label,exact:true}).click();}
async function noteMenu(id,label){await row(id).click({button:'right'});await page.getByRole('menuitem',{name:label,exact:true}).click();}
async function popupInput(title,value,action){const dialog=page.getByRole('dialog',{name:title,exact:true});await expect(dialog).toBeVisible();await dialog.getByRole('textbox').fill(value);await dialog.getByRole('button',{name:action,exact:true}).click();await expect(dialog).toHaveCount(0);}
async function state(){return page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('vellum-studio');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});try{const read=store=>new Promise((resolve,reject)=>{const req=db.transaction(store).objectStore(store).getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});return{notes:await read('notes'),folders:await read('folders')};}finally{db.close();}});}
async function screenshot(name){await page.waitForTimeout(300);await page.screenshot({path:`test-results/${name}.png`});}
async function moveDialog(name,destination,placement='bottom'){
 const dialog=page.getByRole('dialog',{name,exact:true});await expect(dialog).toBeVisible();await dialog.getByRole('radio',{name:destination,exact:true}).click();await chooseOption(page,'Position in destination',placement);await dialog.getByRole('button',{name:name,exact:true}).click();await expect(dialog).toHaveCount(0);
}
try{
 await page.goto(base);await expect(page.locator('.vellum-prose')).toBeVisible();await page.waitForTimeout(800);
 // Search focus is carried by the rounded field, not an inner rectangle.
 await page.keyboard.press('Control+k');const search=page.getByPlaceholder('Search notes, code, #tags, anything…');await search.focus();await expect(search).toHaveCSS('outline-style','none');assert.notEqual(await page.locator('.global-search-input').evaluate(el=>getComputedStyle(el).boxShadow),'none');await screenshot('organization-search-focus');await page.keyboard.press('Escape');
 // The custom folder prompt validates empty names and supports cancel.
 await page.getByTitle('New folder',{exact:true}).click();await page.getByRole('dialog',{name:'New folder',exact:true}).getByRole('button',{name:'Create folder',exact:true}).click();await expect(page.locator('.dialog-error')).toContainText('enter a value');await screenshot('organization-custom-prompt');await popupInput('New folder','Writing','Create folder');
 const writingId=await page.locator('.folder-nav').filter({hasText:'Writing'}).getAttribute('data-folder-id');
 await folderMenu(writingId,'Rename folder');await popupInput('Rename folder','Work','Save name');await expect(folder(writingId)).toContainText('Work');
 await folderMenu(writingId,'New nested folder');await popupInput('New subfolder','Drafts','Create folder');
 const draftsId=await page.locator('.folder-nav').filter({hasText:'Drafts'}).getAttribute('data-folder-id');
 await expect(branch(writingId).locator(`[data-folder-id="${draftsId}"]`)).toBeVisible();
 // Native HTML drag/drop moves a note into a collapsed folder and expands the destination.
 await row('physics').dragTo(folder('journal'),{targetPosition:{x:100,y:20}});
 await expect(branch('journal').locator('[data-note-id="physics"]')).toBeVisible();
 await expect(page.getByLabel('Note title')).toHaveValue('Physics & Data Lab');
 await noteMenu('physics','Move note…');await screenshot('organization-move-note');await moveDialog('Move note','Work', 'top');
 await expect(branch(writingId).locator('[data-note-id="physics"]')).toBeVisible();
 // Move a second note, then reorder notes within their destination.
 await row('calculus').dragTo(folder(writingId),{targetPosition:{x:100,y:20}});
 await expect(branch(writingId).locator('[data-note-id="calculus"]')).toBeVisible();
 await row('calculus').dragTo(row('physics'),{targetPosition:{x:80,y:3}});
 assert.deepEqual(await branch(writingId).locator(':scope > .folder-children > .note-row').evaluateAll(rows=>rows.map(row=>row.dataset.noteId)),['calculus','physics']);
 await noteMenu('physics','Move to top');
 assert.deepEqual(await branch(writingId).locator(':scope > .folder-children > .note-row').evaluateAll(rows=>rows.map(row=>row.dataset.noteId)),['physics','calculus']);
 // Folder nesting, top/bottom order controls, and drag reorder.
 await folder(writingId).dragTo(folder('projects'),{targetPosition:{x:100,y:20}});
 await expect(branch('projects').locator(`[data-folder-id="${writingId}"]`)).toBeVisible();
 await folderMenu(writingId,'Move folder…');
 await expect(page.getByRole('dialog',{name:'Move folder',exact:true}).getByRole('radio',{name:'Personal projects / Work',exact:true})).toHaveCount(0);
 await moveDialog('Move folder','Top-level folders','top');
 assert.equal((await page.locator('.folders > .folder-branch > .folder-nav').evaluateAll(rows=>rows.map(row=>row.dataset.folderId)))[0],writingId);
 await folderMenu(writingId,'Move to bottom');
 assert.equal((await page.locator('.folders > .folder-branch > .folder-nav').evaluateAll(rows=>rows.map(row=>row.dataset.folderId))).at(-1),writingId);
 await folder(writingId).dragTo(folder('journal'),{targetPosition:{x:100,y:2}});
 assert.equal((await page.locator('.folders > .folder-branch > .folder-nav').evaluateAll(rows=>rows.map(row=>row.dataset.folderId)))[0],writingId);
 await screenshot('organization-library');
 // Non-empty folder deletion keeps notes, nested folders, and their data.
 await folderMenu(writingId,'Delete folder');const deletion=page.getByRole('dialog',{name:'Delete “Work”?',exact:true});await expect(deletion).toContainText('Nothing inside this folder will be deleted.');await screenshot('organization-delete-folder');await deletion.getByRole('button',{name:'Cancel',exact:true}).click();await expect(folder(writingId)).toBeVisible();
 await folderMenu(writingId,'Delete folder');await page.getByRole('dialog',{name:'Delete “Work”?',exact:true}).getByRole('button',{name:'Delete folder',exact:true}).click();
 await expect(folder(writingId)).toHaveCount(0);await expect(row('physics')).toBeVisible();await expect(folder(draftsId)).toBeVisible();
 await page.waitForTimeout(850);let stored=await state();assert.ok(!stored.folders.some(folder=>folder.id===writingId));assert.equal(stored.notes.find(note=>note.id==='physics').folder,'');assert.equal(stored.notes.find(note=>note.id==='calculus').folder,'');assert.ok(!stored.folders.find(folder=>folder.id===draftsId).parent);
 await page.reload();await expect(page.locator('.vellum-prose')).toBeVisible();await page.waitForTimeout(900);await expect(folder(writingId)).toHaveCount(0);await expect(row('physics')).toBeVisible();
 // Styled link prompt, URL validation, Escape cancellation, and safe permanent deletion.
 await page.keyboard.press('Control+Alt+l');await popupInput('Insert link','https://example.com','Insert link');
 await page.keyboard.press('Control+Alt+l');await page.getByRole('dialog',{name:'Insert link',exact:true}).getByRole('textbox').fill('javascript:bad');await page.getByRole('dialog',{name:'Insert link',exact:true}).getByRole('button',{name:'Insert link',exact:true}).click();await expect(page.locator('.dialog-error')).toContainText('http');await page.keyboard.press('Escape');await expect(page.locator('.action-dialog-overlay')).toHaveCount(0);
 await page.keyboard.press('Control+Shift+Backspace');await expect(page.getByRole('dialog',{name:'Move note to Trash?',exact:true})).toBeVisible();await page.getByRole('dialog',{name:'Move note to Trash?',exact:true}).getByRole('button',{name:'Cancel',exact:true}).click();await expect(page.getByLabel('Note title')).toHaveValue('Physics & Data Lab');
 // Touch/keyboard users can move and rename without any drag gesture.
 await page.setViewportSize({width:390,height:844});await page.getByTitle('Toggle sidebar').click();await folderMenu(draftsId,'Move folder…');await screenshot('organization-mobile-move');await moveDialog('Move folder','Journal');await expect(branch('journal').locator(`[data-folder-id="${draftsId}"]`)).toBeVisible();
 await folderMenu(draftsId,'Rename folder');await screenshot('organization-mobile-prompt');await page.keyboard.press('Escape');await expect(page.locator('.action-dialog-overlay')).toHaveCount(0);await expect(folder(draftsId)).toContainText('Drafts');
 // A nested permanent-delete confirmation can be cancelled without closing Trash.
 await page.getByRole('button',{name:'New note',exact:false}).first().click();await page.getByLabel('Note title').fill('Disposable organization check');
 await page.getByTitle('More note actions').click();await page.getByRole('button',{name:'Move to trash',exact:true}).click();
 await page.getByTitle('Toggle sidebar').click();await page.getByRole('button',{name:'Trash',exact:true}).click();
 const disposable=page.locator('.trash-item').filter({hasText:'Disposable organization check'});
 await disposable.getByTitle('Delete permanently',{exact:true}).click();await expect(page.getByRole('dialog',{name:'Delete note permanently?',exact:true})).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('.trash-list')).toBeVisible();
 await disposable.getByTitle('Delete permanently',{exact:true}).click();await page.getByRole('dialog',{name:'Delete note permanently?',exact:true}).getByRole('button',{name:'Delete permanently',exact:true}).click();await expect(disposable).toHaveCount(0);await page.getByTitle('Close dialog',{exact:true}).click();
 // Deleting the last folder must not resurrect seed folders on reload.
 while(await page.locator('.folders [data-folder-id]').count()){
   const id=await page.locator('.folders [data-folder-id]').first().getAttribute('data-folder-id');
   await folderMenu(id,'Delete folder');await page.locator('.action-dialog').getByRole('button',{name:'Delete folder',exact:true}).click();
 }
 await page.waitForTimeout(850);stored=await state();assert.equal(stored.folders.length,0);assert.equal(stored.notes.filter(note=>!note.deletedAt).length,4);
 await page.reload();await page.waitForTimeout(1000);await page.getByTitle('Toggle sidebar').click();await expect(page.locator('.folders [data-folder-id]')).toHaveCount(0);await expect(page.locator('.folders .note-row')).toHaveCount(4);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);assert.deepEqual(nativeDialogs,[]);
 console.log('PASS: rounded search focus, custom prompt validation/cancel, create/rename/nest folders, real note/folder drag-drop, note relative order, top/bottom folder controls, move dialogs and descendant exclusion, safe nonempty folder deletion, persistence, custom link/trash prompts, URL validation, mobile moves. No native dialogs or page errors.');
}catch(error){await screenshot('organization-failure');console.error('Page errors:',errors,'Native dialogs:',nativeDialogs);throw error;}finally{await browser.close();}
