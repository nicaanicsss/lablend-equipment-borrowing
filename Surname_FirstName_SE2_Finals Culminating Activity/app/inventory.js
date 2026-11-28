/*
 * inventory.js
 * Business logic for LabLend - the Laboratory Equipment Borrowing System.
 * This file has no HTML code, so it can be tested on its own (see test.js).
 */

const INITIAL_EQUIPMENT = [
  { id: "EQ001", name: "Keyboard",   total: 10, available: 10, photo: "assets/keyboard.png",  tagline: "type it out, return it in." },
  { id: "EQ002", name: "Mouse",      total: 15, available: 15, photo: "assets/mouse.png",     tagline: "point, click, give it back." },
  { id: "EQ003", name: "HDMI Cable", total: 5,  available: 5,  photo: "assets/hdmi.png",      tagline: "plug in your presentation." },
  { id: "EQ004", name: "Projector",  total: 3,  available: 3,  photo: "assets/projector.png", tagline: "big screen for big ideas." },
  { id: "EQ005", name: "Headset",    total: 8,  available: 8,  photo: "assets/headset.png",   tagline: "listen closely, talk clearly." }
];

const STATUS = { BORROWED: "Borrowed", RETURNED: "Returned" };

class BorrowingSystem {
  constructor(savedData) {
    if (savedData) {
      this.equipment = savedData.equipment;
      this.transactions = savedData.transactions;
      this.nextId = savedData.nextId;
      this.rejections = savedData.rejections || [];
    } else {
      this.reset();
    }
  }

  reset() {
    // Copy each record so the initial list is never changed.
    this.equipment = INITIAL_EQUIPMENT.map(item => ({ ...item }));
    this.transactions = [];
    this.rejections = [];   // every rejected borrow or return attempt
    this.nextId = 1;
  }

  findEquipment(equipmentId) {
    return this.equipment.find(item => item.id === equipmentId);
  }

  findTransaction(transactionId) {
    return this.transactions.find(t => t.id === transactionId);
  }

  // The ID the next transaction will get, e.g. "005".
  peekNextId() {
    return String(this.nextId).padStart(3, "0");
  }

  // Keeps a record of a rejected attempt (shown in the "Today" panel).
  reject(type, errors) {
    this.rejections.push({ type, reason: errors.join(" "), date: new Date().toISOString() });
    return { success: false, errors };
  }

  // Checks the borrow form. Returns a list of error messages (empty = valid).
  validateBorrow(studentName, studentId, equipmentId, quantityText) {
    const errors = [];
    const quantity = Number(quantityText);

    if (!studentName || studentName.trim() === "") {
      errors.push("Student name is required.");
    }
    if (!studentId || studentId.trim() === "") {
      errors.push("Student ID is required.");
    }

    const item = this.findEquipment(equipmentId);
    if (!item) {
      errors.push("Please select a valid equipment.");
    }

    if (String(quantityText).trim() === "" || !Number.isInteger(quantity) || quantity <= 0) {
      errors.push("Quantity must be a whole number greater than 0.");
    } else if (item && quantity > item.available) {
      errors.push(`Insufficient stock: only ${item.available} ${item.name}(s) available.`);
    }

    return errors;
  }

  // Records a borrowing transaction and decreases the available quantity.
  borrow(studentName, studentId, equipmentId, quantityText) {
    const errors = this.validateBorrow(studentName, studentId, equipmentId, quantityText);
    if (errors.length > 0) {
      return this.reject("borrow", errors);
    }

    const item = this.findEquipment(equipmentId);
    const quantity = Number(quantityText);
    item.available -= quantity;

    const transaction = {
      id: this.peekNextId(),
      studentName: studentName.trim(),
      studentId: studentId.trim(),
      equipmentId: item.id,
      equipmentName: item.name,
      quantity,
      borrowDate: new Date().toISOString(),
      returnDate: null,
      status: STATUS.BORROWED
    };
    this.nextId++;
    this.transactions.push(transaction);

    return { success: true, transaction };
  }

  // Processes a return and restores the available quantity.
  returnItem(transactionId) {
    const transaction = this.findTransaction(transactionId);
    if (!transaction) {
      return this.reject("return", ["Transaction not found."]);
    }
    if (transaction.status === STATUS.RETURNED) {
      return this.reject("return", [`Transaction ${transactionId} was already returned. Stock was not changed.`]);
    }

    const item = this.findEquipment(transaction.equipmentId);
    item.available += transaction.quantity;
    transaction.status = STATUS.RETURNED;
    transaction.returnDate = new Date().toISOString();

    return { success: true, transaction };
  }

  getSummary() {
    const total = this.equipment.reduce((sum, item) => sum + item.total, 0);
    const available = this.equipment.reduce((sum, item) => sum + item.available, 0);
    return { total, available, borrowed: total - available };
  }

  // Transactions that are still out (not yet returned).
  getOpenTransactions() {
    return this.transactions.filter(t => t.status === STATUS.BORROWED);
  }

  // Counts for the "Today" panel.
  getTodayCounts(now = new Date()) {
    const isToday = iso => iso && new Date(iso).toDateString() === now.toDateString();
    return {
      borrowed: this.transactions.filter(t => isToday(t.borrowDate)).length,
      returned: this.transactions.filter(t => isToday(t.returnDate)).length,
      rejected: this.rejections.filter(r => isToday(r.date)).length
    };
  }

  toJSON() {
    return { equipment: this.equipment, transactions: this.transactions, nextId: this.nextId, rejections: this.rejections };
  }
}

// Lets Node.js load this file for testing; ignored by the browser.
if (typeof module !== "undefined") {
  module.exports = { BorrowingSystem, STATUS, INITIAL_EQUIPMENT };
}
