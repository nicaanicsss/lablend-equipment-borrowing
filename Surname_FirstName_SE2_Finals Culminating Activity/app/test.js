/*
 * test.js - runs the Task 5 test cases on the business logic.
 * Run with:  node test.js
 */
const { BorrowingSystem } = require("./inventory.js");

const system = new BorrowingSystem(null);
const results = [];

function check(id, scenario, expected, actual, passed) {
  results.push({ id, scenario, expected, actual, result: passed ? "PASS" : "FAIL" });
}

// TC-01: Borrow two keyboards
let before = system.findEquipment("EQ001").available;
let r = system.borrow("Juan Dela Cruz", "2023-00123", "EQ001", "2");
let after = system.findEquipment("EQ001").available;
const keyboardTxn = r.transaction;
check("TC-01", "Borrow two keyboards", "Available quantity decreases from 10 to 8",
  `Transaction ${keyboardTxn.id} saved; keyboards ${before} -> ${after}`, r.success && before === 10 && after === 8);

// TC-02: Borrow 20 mice
r = system.borrow("Maria Santos", "2023-00456", "EQ002", "20");
check("TC-02", "Borrow 20 mice", "Transaction rejected due to insufficient stock",
  `Rejected: "${r.errors && r.errors.join(" ")}"; mice still ${system.findEquipment("EQ002").available}`,
  !r.success && system.findEquipment("EQ002").available === 15);

// TC-03: Return two borrowed keyboards
before = system.findEquipment("EQ001").available;
r = system.returnItem(keyboardTxn.id);
after = system.findEquipment("EQ001").available;
check("TC-03", "Return two borrowed keyboards", "Available quantity increases from 8 to 10",
  `Transaction ${keyboardTxn.id} marked ${r.transaction.status}; keyboards ${before} -> ${after}`,
  r.success && before === 8 && after === 10);

// TC-04: Submit an empty student name
const count = system.transactions.length;
r = system.borrow("   ", "2023-00789", "EQ003", "1");
check("TC-04", "Submit an empty student name", "Validation message displayed",
  `Rejected: "${r.errors && r.errors.join(" ")}"; no transaction saved`,
  !r.success && r.errors.includes("Student name is required.") && system.transactions.length === count);

// TC-05: Return an already returned item
r = system.returnItem(keyboardTxn.id);
check("TC-05", "Return an already returned item", "Duplicate return rejected",
  `Rejected: "${r.errors && r.errors.join(" ")}"; keyboards still ${system.findEquipment("EQ001").available}`,
  !r.success && system.findEquipment("EQ001").available === 10);

// Extra checks: invalid quantity entries
const extra = [["0", "zero"], ["-3", "negative"], ["1.5", "decimal"], ["abc", "text"], ["", "blank"]];
for (const [qty, label] of extra) {
  r = system.borrow("Ana Reyes", "2023-00999", "EQ004", qty);
  check("EXTRA", `Quantity "${qty}" (${label})`, "Rejected", r.success ? "Accepted" : `Rejected: "${r.errors.join(" ")}"`, !r.success);
}

// Extra check: the "Today" panel counts (1 borrow, 1 return, 8 rejected attempts above)
const today = system.getTodayCounts();
check("EXTRA", "Today panel counts", "1 borrowed, 1 returned, 8 rejected",
  `${today.borrowed} borrowed, ${today.returned} returned, ${today.rejected} rejected`,
  today.borrowed === 1 && today.returned === 1 && today.rejected === 8);

console.table(results);
const failed = results.filter(x => x.result === "FAIL").length;
console.log(failed === 0 ? "All tests passed." : `${failed} test(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
