import {test,expect} from '@playwright/test';
test.use({actionTimeout:30000});
test.setTimeout(90000);

test.beforeEach(async({page})=>{
 if(process.env.LIVE_API)await page.route('**/api/**',async route=>{const url=new URL(route.request().url());const response=await route.fetch({url:'https://bkkgeo.vercel.app'+url.pathname+url.search});await route.fulfill({response});});
});
test('priority order, saved districts persist and can enter comparison',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/find');
 await page.getByLabel('เรียงเขตตามความสำคัญ').selectOption('population_density');
 await expect(page.locator('.ranking-reason')).toHaveCount(50);
 const values=await page.locator('.ranking-reason').allTextContents();
 const numbers=values.map(v=>Number(v.match(/ประชากร ([\d,.]+)/)?.[1].replaceAll(',','')));
 expect(numbers.every(Number.isFinite)).toBe(true);expect(numbers).toEqual([...numbers].sort((a,b)=>a-b));
 const first=page.locator('.finder-card').first();const name=await first.locator('.finder-card-select strong').textContent();
 await first.getByRole('button',{name:'บันทึกเขต',exact:true}).click();
 await page.reload();
 await expect(page.getByRole('region',{name:'เขตที่บันทึก'})).toContainText(name!);
 const saved=page.locator('.saved-list article').first();await saved.getByRole('button',{name:'เพิ่มเพื่อเปรียบเทียบ'}).click();
 await page.goto('/compare?districts=1007');await expect(page.getByText('เลือกอีก 1 เขตเพื่อเริ่มเปรียบเทียบ',{exact:true})).toBeVisible();
 await page.getByLabel('เพิ่มเขต',{exact:true}).selectOption('1030');await page.getByRole('button',{name:'เพิ่มเขต',exact:false}).click();
 await expect(page.locator('.summary-cards article')).toHaveCount(3);
 await expect(page.locator('.comparison-summary')).toContainText('จุดเปอร์เซ็นต์');
 await page.screenshot({path:'test-results/decision-desktop.png',fullPage:true});
 await page.evaluate(()=>{document.documentElement.dataset.theme='dark';});
 await page.setViewportSize({width:390,height:844});
 await page.locator('.comparison-summary').screenshot({path:'test-results/decision-mobile-dark.png'});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});
test('summary handles ties and missing values without treating missing as zero',async({page})=>{
 await page.route('**/api/compare?*',async route=>{
 const response=await route.fetch({url:process.env.LIVE_API?'https://bkkgeo.vercel.app/api/compare?districts=1007,1030':route.request().url()});
 const rows=await response.json();rows.forEach((r:any)=>r.transit_coverage=25);rows[0].population_density=null;rows[1].population_density=4000;
 await route.fulfill({response,json:rows});
 });
 await page.goto('/compare?districts=1007,1030');
 await expect(page.locator('.comparison-summary')).toContainText('มีค่าเท่ากันที่',{timeout:30000});
 await expect(page.locator('.comparison-summary')).toContainText('ข้อมูลไม่พอสำหรับเปรียบเทียบ');
 await expect(page.locator('.comparison-summary')).toContainText('ไม่ถือเป็นศูนย์');
});
