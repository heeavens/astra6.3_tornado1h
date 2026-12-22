export default async ({page,snap,wait})=>{
 await wait(350);await snap('menu')
 for(const [w,h] of [[1280,720],[1024,768],[412,892],[1920,850]]){
 await page.setViewport({width:w,height:h});await wait(100);await snap('menu'+w)
 }
}
