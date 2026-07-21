// Fixtures moved to the first-class `mocks/` dir so they can be shared with the
// MSW browser worker used for accessibility-audit builds (Metro cannot resolve
// modules under __tests__). Re-exported here so existing test imports keep working.
export { isoDaysFromNow, meFixture, eventFixture, attendeesFixture } from "@/mocks/fixtures";
