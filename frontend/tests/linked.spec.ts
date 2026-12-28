import {test,expect,type Page} from '@playwright/test';
import type {District} from '../src/types';

test.use({reducedMotion:'reduce',viewport:{width:1440,height:1250}});

async function open(page:Page){
  await page.goto('/?metric=transit_coverage');
  await page.locator('.join-views').click();
  await expect(page.locator('.map')).toHaveAttribute('data-rendered-districts','50');
  await expect(page.locator('tbody tr[data-district]')).toHaveCount(50);
  await page.evaluate(()=>document.fonts.ready);
}
const query=(page:Page,key:string)=>new URL(page.url()).searchParams.get(key);
const codes=(page:Page,selector:string)=>page.locator(selector).evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-district')!));

test('linked hover moves between map, scatter and table without committing a selection',async({page})=>{
  await open(page);
  const link=page.url();
  const map=page.locator('.map');
  await page.locator('.maplibregl-canvas').hover();
  await expect(page.locator('.map-hover')).toBeVisible();
  await expect(map).toHaveAttribute('data-linked',/^10\d\d$/);
  const code=(await map.getAttribute('data-linked'))!;
  await expect(page.locator('tbody tr[data-linked]')).toHaveAttribute('data-district',code);
  await expect(page.locator('.scatter-point[data-linked]')).toHaveAttribute('data-district',code);
  const scrollY=await page.evaluate(()=>window.scrollY);
  await page.locator('.scatter-point[data-district="1007"]').hover();
  await expect.poll(()=>page.locator('tbody tr[data-linked]').evaluate(row=>{
    const wrap=row.closest('.table-wrap')!;
    return row.getBoundingClientRect().top>=wrap.querySelector('th')!.getBoundingClientRect().bottom-2
      &&row.getBoundingClientRect().bottom<=wrap.getBoundingClientRect().bottom+2;
  })).toBe(true);
  expect(await page.evaluate(()=>window.scrollY)).toBe(scrollY);
  await expect(map).toHaveAttribute('data-linked','1007');
  await expect(page.locator('.linked-readout')).toContainText('ปทุมวัน');
  await expect(page.locator('tbody tr[data-linked]')).toHaveAttribute('data-district','1007');
  await page.locator('tbody tr[data-district="1030"] .row-pick').hover();
  await expect(map).toHaveAttribute('data-linked','1030');
  await expect(page.locator('.scatter-point[data-linked]')).toHaveAttribute('data-district','1030');
  await expect(page.locator('.scatter-halo')).toHaveCount(1);
  await page.locator('.join-views').hover();
  await expect(page.locator('.scatter-halo')).toHaveCount(0);
  await expect(page).toHaveURL(link);
});

test('reverse brush filters map, table, population and CSV, survives refresh and intersects zone',async({page})=>{
  await open(page);
  const rows:District[]=await (await page.request.get('/api/districts')).json();
  const svg=page.locator('.scatter-scroll svg');
  const [start,end]=await svg.evaluate(el=>{
    const matrix=(el as SVGSVGElement).getScreenCTM()!;
    return [[311,245],[70,55]].map(([x,y])=>{const point=new DOMPoint(x,y).matrixTransform(matrix);return [point.x,point.y];});
  });
  await page.mouse.move(start[0],start[1]);
  await page.mouse.down();
  await page.mouse.move(end[0],end[1],{steps:8});
  await expect(page.locator('.brush-rect')).toBeVisible();
  expect(query(page,'brush')).toBeNull();
  await page.mouse.up();
  await expect(page).toHaveURL(/brush=/);
  const [left,right,low,high]=query(page,'brush')!.split(',').map(Number);
  expect(left).toBe(0);
  expect(right).toBeCloseTo(35,0);
  const max=Math.ceil(Math.max(...rows.map(r=>r.population_density!))/5000)*5000;
  expect(low/max).toBeCloseTo(115/300,2);
  expect(high).toBe(max);
  const subset=rows.filter(r=>r.transit_coverage!=null&&r.population_density!=null&&r.transit_coverage<=right&&r.population_density>=low);
  expect(subset.length).toBeGreaterThan(4);
  expect(subset.some(r=>r.transit_coverage===0)).toBe(true);
  const expected=subset.map(r=>r.district_code).sort();
  await expect(page.locator('.map-filter-note')).toContainText('เน้น '+expected.length+' เขต');
  expect((await codes(page,'.scatter-point')).sort()).toEqual(expected);
  await expect(page.locator('.stat strong').first()).toHaveText(subset.reduce((n,r)=>n+r.population_total!,0).toLocaleString('en-US'));
  await page.locator('.sort-heading').first().click();
  await expect(page.locator('th').first()).toHaveAttribute('aria-sort','ascending');
  const order=await codes(page,'tbody tr');
  expect([...order].sort()).toEqual(expected);
  const url=await page.locator('.table-actions a').getAttribute('href');
  const csv=await (await page.request.get(url!)).text();
  const [header,...data]=csv.trim().split(/\r?\n/);
  const index=header.split(',').indexOf('district_code');
  expect(data.map(line=>line.split(',')[index])).toEqual(order);
  await page.reload();
  await expect(page.locator('tbody tr')).toHaveCount(expected.length);
  await expect(page.locator('.brush-rect')).toHaveCount(1);
  const zone=subset[0].zone;
  await page.getByLabel('กลุ่มเขต',{exact:true}).selectOption(zone);
  await expect(page.locator('tbody tr')).toHaveCount(subset.filter(r=>r.zone===zone).length);
  await page.goBack();
  await expect(page.locator('tbody tr')).toHaveCount(expected.length);
  await page.getByRole('button',{name:'ล้างชุดกรอง'}).click();
  await expect(page.locator('tbody tr')).toHaveCount(50);
});

test('manual picks from each view are independent of the comparison tray',async({page})=>{
  await open(page);
  await page.getByRole('button',{name:'เลือกหลายเขต'}).click();
  await page.locator('.maplibregl-canvas').click();
  await expect(page.locator('tbody tr[data-picked]')).toHaveCount(1);
  const mapId=await page.locator('tbody tr[data-picked]').getAttribute('data-district');
  const [a,b]=['1007','1030','1021'].filter(c=>c!==mapId);
  await page.locator('.scatter-point[data-district="'+a+'"]').press('Enter');
  await page.locator('tbody tr[data-district="'+b+'"] .row-pick').click();
  await expect(page.locator('.scatter-point[data-picked]')).toHaveCount(3);
  await page.getByRole('button',{name:'กรอง 3 เขต'}).click();
  await expect(page.locator('tbody tr')).toHaveCount(3);
  expect(query(page,'pick')).toBe([mapId,a,b].sort().join(','));
  await page.locator('tbody tr[data-district="'+b+'"] td:last-child button').click();
  await expect(page.locator('.comparison-tray')).toContainText('1/4');
  await page.getByRole('button',{name:'แก้ไขชุดเขต'}).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.scatter-point')).toHaveCount(3);
  await page.getByRole('button',{name:'ล้างชุดกรอง'}).click();
  expect(query(page,'districts')).toBe(b);
  await expect(page.locator('tbody tr')).toHaveCount(50);
});

test('mobile numeric brush handles empty results, invalid bounds and reset',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await open(page);
  await page.getByRole('button',{name:'ระบุช่วง'}).click();
  const fields=page.locator('.brush-form input');
  await fields.nth(0).fill('100');
  await page.getByRole('button',{name:'กรองตามช่วง'}).click();
  await expect(page.locator('.brush-form [role=alert]')).toBeVisible();
  await fields.nth(0).fill('99');
  await page.getByRole('button',{name:'กรองตามช่วง'}).click();
  await expect(page.locator('tbody tr')).toHaveCount(0);
  await expect(page.locator('.map-filter-note')).toContainText('เน้น 0 เขต');
  await expect(page.locator('.no-match')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole('button',{name:'รีเซ็ตตัวกรอง'}).click();
  await expect(page.locator('.scatter-point')).toHaveCount(50);
  expect(query(page,'brush')).toBeNull();
});

test.describe('touch controls',()=>{
  test.use({hasTouch:true,viewport:{width:390,height:844},colorScheme:'dark'});
  test('touch brush is opt-in, updates all views and returns to scroll mode',async({page})=>{
    await open(page);
    await page.locator('.view-links').getByText('กราฟ').tap();
    const svg=page.locator('.scatter-scroll svg');
    await expect(svg).not.toHaveCSS('touch-action','none');
    await page.getByRole('button',{name:'ลากกรอบเลือก'}).tap();
    await expect(svg).toHaveCSS('touch-action','none');
    const rect=(await svg.boundingBox())!;
    const session=await page.context().newCDPSession(page);
    const touch=(type:'touchStart'|'touchMove'|'touchEnd',x=0,y=0)=>session.send('Input.dispatchTouchEvent',{
      type,touchPoints:type==='touchEnd'?[]:[{x:rect.x+rect.width*x,y:rect.y+rect.height*y}],
    });
    await touch('touchStart',.14,.135);
    await touch('touchMove',.25,.3);
    await touch('touchMove',.5,.6);
    await touch('touchEnd');
    await expect(page).toHaveURL(/brush=/);
    await expect(svg).not.toHaveCSS('touch-action','none');
    await expect(page.locator('.map-filter-note')).toBeVisible();
    const count=await page.locator('tbody tr').count();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(50);
    await expect(page.locator('.scatter-point')).toHaveCount(count);
    await expect(page.locator('.map-filter-note')).toContainText('เน้น '+count+' เขต');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
});
