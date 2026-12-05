import {test,expect} from "@playwright/test";
test("fixture dashboard, navigation, company and appearance",async({page})=>{
 const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("/");
 await expect(page.getByRole("heading",{name:"Business dashboard"})).toBeVisible();
 await expect(page.getByAltText("EazInvoice — Money Managed Easy")).toBeVisible();
 await page.getByRole("textbox",{name:"Search modules"}).fill("Inventory");
 await page.locator(".results").getByRole("button",{name:"Inventory",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Inventory",exact:true})).toBeVisible();
 await page.getByLabel("Company").selectOption("fixture-b");
 await expect(page.getByRole("heading",{name:"Business dashboard"})).toBeVisible();
 await expect(page.getByText("Sample Company B · Illustrative financial data")).toBeVisible();
 await page.getByRole("button",{name:"Appearance",exact:true}).click();
 await page.getByRole("button",{name:"Royal Purple"}).click();
 await page.getByRole("button",{name:"Done"}).click();
 await page.reload();
 await expect.poll(()=>page.locator(".app").evaluate(el=>getComputedStyle(el).getPropertyValue("--primary").trim().toUpperCase())).toBe("#7C3AED");
 expect(errors).toEqual([]);
});

test("capture implemented dashboard visual evidence",async({page},testInfo)=>{
 await page.setViewportSize({width:1440,height:1000});
 await page.goto("/");
 await expect(page.getByRole("heading",{name:"Business dashboard"})).toBeVisible();
 await page.screenshot({path:testInfo.outputPath("desktop-classic.png"),fullPage:true,animations:"disabled"});
 for(const theme of ["Emerald Executive","Midnight Gold","Slate & Teal","Royal Purple","Graphite"]){
  await page.getByRole("button",{name:"Appearance",exact:true}).click();
  await page.getByRole("button",{name:theme,exact:true}).click();
  await page.getByRole("button",{name:"Done"}).click();
  await page.screenshot({path:testInfo.outputPath(theme.toLowerCase().replace(/[^a-z]+/g,"-")+".png"),fullPage:true,animations:"disabled"});
 }
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:testInfo.outputPath("mobile-web.png"),fullPage:true,animations:"disabled"});
});
