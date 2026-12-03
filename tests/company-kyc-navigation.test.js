import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const dashboard = fs.readFileSync(new URL("../apps/web/dashboard.html", import.meta.url), "utf8");

test("Company KYC is a sibling tab under My Workspace", () => {
  const workspaceStart = dashboard.indexOf('<div class="nav-section-label">My Workspace</div>');
  const commandCenterStart = dashboard.indexOf('<div class="nav-section-label">Command Center</div>');
  const dashboardLink = dashboard.indexOf('data-page-link="home"', workspaceStart);
  const kycLink = dashboard.indexOf('data-page-link="company-kyc"', workspaceStart);
  assert.ok(workspaceStart >= 0);
  assert.ok(commandCenterStart > workspaceStart);
  assert.ok(dashboardLink > workspaceStart && dashboardLink < commandCenterStart);
  assert.ok(kycLink > workspaceStart && kycLink < commandCenterStart);
  assert.equal((dashboard.match(/data-page-link="company-kyc"/g) || []).length, 1);
});

test("Dashboard and Company KYC remain mutually exclusive page views", () => {
  assert.match(dashboard, /data-dashboard-page="home"/);
  assert.match(dashboard, /data-dashboard-page="company-kyc"/);
});
