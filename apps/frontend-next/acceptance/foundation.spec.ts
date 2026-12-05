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
