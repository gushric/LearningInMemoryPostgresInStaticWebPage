import { PGlite } from '@electric-sql/pglite';

// =========================================================================
// 🐘 PGLITE INITIALIZATION
// =========================================================================
// We create a new instance of PGLite. 
// By providing 'idb://postgres-learning-db', PGLite uses the browser's 
// IndexedDB storage engine to persist database state across page reloads.
// In SQL Server terms, this is somewhat analogous to attaching an MDF/LDF 
// file, though entirely abstracted away in the browser.
const db = new PGlite('idb://postgres-learning-db');

// =========================================================================
// DOM ELEMENTS
// =========================================================================
// Form references
const formManager = document.getElementById('form-manager');
const formEmployee = document.getElementById('form-employee');

// Manager inputs
const mgrFirstName = document.getElementById('mgr-first-name');
const mgrLastName = document.getElementById('mgr-last-name');
const mgrMode = document.getElementById('manager-mode'); // 'add' or 'update'
const mgrUpdateId = document.getElementById('mgr-update-id');

const btnCancelManager = document.getElementById('btn-cancel-manager');
const btnSubmitManager = document.getElementById('btn-submit-manager');

// Employee inputs
const empFirstName = document.getElementById('emp-first-name');
const empLastName = document.getElementById('emp-last-name');
const empManager = document.getElementById('emp-manager'); // Select drop down
const empMode = document.getElementById('employee-mode');
const empUpdateId = document.getElementById('emp-update-id');

const btnCancelEmployee = document.getElementById('btn-cancel-employee');
const btnSubmitEmployee = document.getElementById('btn-submit-employee');

// Tables
const tableManagers = document.getElementById('table-managers').querySelector('tbody');
const tableEmployees = document.getElementById('table-employees').querySelector('tbody');

// Utility Buttons
const btnExport = document.getElementById('btn-export');
const btnReset = document.getElementById('btn-reset');
const fileImport = document.getElementById('file-import');

// =========================================================================
// DATABASE SETUP & SCHEMA DEFINITION
// =========================================================================
async function initDatabase() {
  // Postgres (and PGlite) supports running multiple statements in one query execution.
  // 
  // [SQL Server comparison in comments:]
  // 1. SERIAL: In PostgreSQL, 'SERIAL' corresponds to 'INT IDENTITY(1,1)' in SQL Server.
  //    It automatically creates a sequence behind the scenes.
  // 2. PRIMARY KEY: Syntax is identical to SQL Server.
  // 3. FOREIGN KEY: Syntax is identical.
  // 4. ON DELETE RESTRICT: 
  //    In SQL Server, the default behavior of a foreign key is equivalent to RESTRICT
  //    (it throws an error if you delete a parent with children). Postgres explicitly provides
  //    'RESTRICT' to prevent deletion.
  
  const schemaDDL = `
    CREATE TABLE IF NOT EXISTS Managers (
      ManagerId SERIAL PRIMARY KEY,
      FirstName VARCHAR(100) NOT NULL,
      LastName VARCHAR(100) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS Employees (
      EmployeeId SERIAL PRIMARY KEY,
      FirstName VARCHAR(100) NOT NULL,
      LastName VARCHAR(100) NOT NULL,
      ManagerId INT NOT NULL,
      CONSTRAINT fk_manager
        FOREIGN KEY (ManagerId) 
        REFERENCES Managers (ManagerId)
        ON DELETE RESTRICT
    );
  `;
  
  try {
    // We use db.exec() instead of db.query() here because we are running multiple statements
    // separated by semicolons. db.query() expects a single prepared statement.
    await db.exec(schemaDDL);
    showToast("Database Initialized successfully.", "success");
    await renderAll();
  } catch (error) {
    console.error("Initialization error:", error);
    showToast("Failed to initialize database.", "error");
  }
}

// =========================================================================
// UI HELPERS (NOTIFICATIONS)
// =========================================================================
function showToast(message, type = "success") {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = type === 'success' ? `✅ ${message}` : `❌ ${message}`;
  
  container.appendChild(toast);
  
  // Auto-remove after animation completes
  setTimeout(() => toast.remove(), 5000);
}

// =========================================================================
// DATA FETCHING & RENDERING
// =========================================================================

async function renderAll() {
  await fetchManagers();
  await fetchEmployees();
}

async function fetchManagers() {
  try {
    // SELECT query to fetch all managers
    const result = await db.query(`SELECT ManagerId, FirstName, LastName FROM Managers ORDER BY ManagerId ASC`);
    
    // Clear DOM before iterating
    tableManagers.innerHTML = '';
    empManager.innerHTML = '<option value="" disabled selected>Select a Manager...</option>';

    // The result object from PGLite encapsulates the rows in the `.rows` property.
    result.rows.forEach(mgr => {
      // 1. Add to HTML Table
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${mgr.managerid}</td>
        <td>${mgr.firstname}</td>
        <td>${mgr.lastname}</td>
        <td class="row-actions">
          <button class="btn-icon edit" title="Edit Manager" data-id="${mgr.managerid}" data-fn="${mgr.firstname}" data-ln="${mgr.lastname}">✏️</button>
          <button class="btn-icon delete" title="Delete Manager" data-id="${mgr.managerid}">🗑️</button>
        </td>
      `;
      tableManagers.appendChild(tr);
      
      // 2. Add to Employee form <select> dropdown
      const option = document.createElement('option');
      option.value = mgr.managerid;
      option.textContent = `${mgr.firstname} ${mgr.lastname} (ID: ${mgr.managerid})`;
      empManager.appendChild(option);
    });

    // Attach event listeners dynamically to the rendered buttons
    attachManagerTableEvents();
    
  } catch(err) {
    showToast("Error fetching Managers", "error");
    console.error(err);
  }
}

async function fetchEmployees() {
  try {
    // Basic SELECT querying both tables using an INNER JOIN.
    // In SQL Server, the query syntax for JOINS is absolutely identical here.
    const query = `
      SELECT 
        e.EmployeeId, 
        e.FirstName as EmpFirst, 
        e.LastName as EmpLast, 
        m.ManagerId,
        m.FirstName as MgrFirst, 
        m.LastName as MgrLast
      FROM Employees e
      JOIN Managers m ON e.ManagerId = m.ManagerId
      ORDER BY e.EmployeeId ASC
    `;
    const result = await db.query(query);
    tableEmployees.innerHTML = '';

    result.rows.forEach(emp => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${emp.employeeid}</td>
        <td>${emp.empfirst}</td>
        <td>${emp.emplast}</td>
        <td>${emp.mgrfirst} ${emp.mgrlast} (ID: ${emp.managerid})</td>
        <td class="row-actions">
          <button class="btn-icon edit" title="Edit Employee" data-id="${emp.employeeid}" data-fn="${emp.empfirst}" data-ln="${emp.emplast}" data-mid="${emp.managerid}">✏️</button>
          <button class="btn-icon delete" title="Delete Employee" data-id="${emp.employeeid}">🗑️</button>
        </td>
      `;
      tableEmployees.appendChild(tr);
    });

    attachEmployeeTableEvents();
    
  } catch(err) {
    showToast("Error fetching Employees", "error");
    console.error(err);
  }
}

// =========================================================================
// MANAGERS: INSERT / UPDATE / DELETE
// =========================================================================

formManager.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const firstName = mgrFirstName.value.trim();
  const lastName = mgrLastName.value.trim();
  const mode = mgrMode.value;

  try {
    if (mode === 'add') {
      // PARAMETERIZED INSERT
      // Postgres uses $1, $2, $3 for positional parameters, avoiding SQL injection.
      // Unlike SQL Server where you typically use @param1, @param2.
      // Also note we do not insert 'ManagerId' because it is a SERIAL pseudo-type.
      const sql = `INSERT INTO Managers (FirstName, LastName) VALUES ($1, $2)`;
      await db.query(sql, [firstName, lastName]);
      showToast("Manager added successfully", "success");
      
    } else if (mode === 'update') {
      // PARAMETERIZED UPDATE
      const id = parseInt(mgrUpdateId.value, 10);
      const sql = `UPDATE Managers SET FirstName = $1, LastName = $2 WHERE ManagerId = $3`;
      await db.query(sql, [firstName, lastName, id]);
      showToast("Manager updated successfully", "success");
      cancelManagerEdit();
    }
    
    // Clear form and re-render completely to reflect changes
    formManager.reset();
    await renderAll();
    
  } catch (err) {
    console.error(err);
    showToast(`Failed to save manager: ${err.message}`, 'error');
  }
});

function attachManagerTableEvents() {
  document.querySelectorAll('#table-managers .btn-icon.delete').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = parseInt(e.currentTarget.dataset.id, 10);
      try {
        // Here we attempt a DELETE.
        // Because of the 'ON DELETE RESTRICT' constraint on the foreign key,
        // if this ManagerID exists in the Employees table, Postgres will throw an error automatically.
        const sql = `DELETE FROM Managers WHERE ManagerId = $1`;
        await db.query(sql, [id]);
        showToast("Manager deleted successfully", "success");
        await renderAll();
      } catch (err) {
        // E.g. "update or delete on table "managers" violates foreign key constraint"
        console.error(err);
        showToast("Cannot delete Manager: They are currently assigned to an employee.", "error");
      }
    });
  });

  document.querySelectorAll('#table-managers .btn-icon.edit').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const data = e.currentTarget.dataset;
      mgrMode.value = 'update';
      mgrUpdateId.value = data.id;
      mgrFirstName.value = data.fn;
      mgrLastName.value = data.ln;
      
      btnSubmitManager.textContent = "💾 Update Manager";
      btnCancelManager.classList.remove('hidden');
    });
  });
}

function cancelManagerEdit() {
  formManager.reset();
  mgrMode.value = 'add';
  mgrUpdateId.value = '';
  btnSubmitManager.textContent = "➕ Add Manager";
  btnCancelManager.classList.add('hidden');
}
btnCancelManager.addEventListener('click', cancelManagerEdit);


// =========================================================================
// EMPLOYEES: INSERT / UPDATE / DELETE
// =========================================================================

formEmployee.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const firstName = empFirstName.value.trim();
  const lastName = empLastName.value.trim();
  const managerId = parseInt(empManager.value, 10);
  const mode = empMode.value;

  try {
    if (mode === 'add') {
      const sql = `INSERT INTO Employees (FirstName, LastName, ManagerId) VALUES ($1, $2, $3)`;
      await db.query(sql, [firstName, lastName, managerId]);
      showToast("Employee added successfully", "success");
      
    } else if (mode === 'update') {
      const id = parseInt(empUpdateId.value, 10);
      const sql = `UPDATE Employees SET FirstName = $1, LastName = $2, ManagerId = $3 WHERE EmployeeId = $4`;
      await db.query(sql, [firstName, lastName, managerId, id]);
      showToast("Employee updated successfully", "success");
      cancelEmployeeEdit();
    }
    
    formEmployee.reset();
    await fetchEmployees();
    
  } catch (err) {
    console.error(err);
    showToast(`Failed to save employee: ${err.message}`, 'error');
  }
});

function attachEmployeeTableEvents() {
  document.querySelectorAll('#table-employees .btn-icon.delete').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = parseInt(e.currentTarget.dataset.id, 10);
      try {
        const sql = `DELETE FROM Employees WHERE EmployeeId = $1`;
        await db.query(sql, [id]);
        showToast("Employee deleted successfully", "success");
        await fetchEmployees();
      } catch (err) {
        console.error(err);
        showToast("Failed to delete employee", "error");
      }
    });
  });

  document.querySelectorAll('#table-employees .btn-icon.edit').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const data = e.currentTarget.dataset;
      empMode.value = 'update';
      empUpdateId.value = data.id;
      empFirstName.value = data.fn;
      empLastName.value = data.ln;
      empManager.value = data.mid;
      
      btnSubmitEmployee.textContent = "💾 Update Employee";
      btnCancelEmployee.classList.remove('hidden');
    });
  });
}

function cancelEmployeeEdit() {
  formEmployee.reset();
  empMode.value = 'add';
  empUpdateId.value = '';
  btnSubmitEmployee.textContent = "➕ Add Employee";
  btnCancelEmployee.classList.add('hidden');
}
btnCancelEmployee.addEventListener('click', cancelEmployeeEdit);


// =========================================================================
// UTILITIES: RESET / JSON DUMP / JSON LOAD
// =========================================================================

// Utility: Reset the entire database back to zero records
btnReset.addEventListener('click', async () => {
  if (!confirm("Are you sure you want to completely clear the entire database? This cannot be undone.")) return;
  
  try {
    // TRUNCATE is the optimal way to clear out tables rapidly.
    // Equivalent in both SQL Server and Postgres.
    // We CASCADE because of the foreign key constraint. SQL Server does not support CASCADE
    // on TRUNCATE, you would generally have to DELETE FROM child table, then parent table.
    // Postgres supports `TRUNCATE TABLE tablename CASCADE` which forces emptying related tables!
    // However, to be explicit for learning, we issue it on both.
    await db.query(`TRUNCATE TABLE Employees, Managers RESTART IDENTITY CASCADE`);
    // 'RESTART IDENTITY' behaves like 'DBCC CHECKIDENT('tableName', RESEED, 0)' in SQL Server.
    
    showToast("Database has been reset to zero records.", "success");
    await renderAll();
  } catch(err) {
    console.error(err);
    showToast("Error resetting database", "error");
  }
});

// Utility: Dump Database to JSON file
btnExport.addEventListener('click', async () => {
  try {
    const mgrResult = await db.query(`SELECT * FROM Managers ORDER BY ManagerId ASC`);
    const empResult = await db.query(`SELECT * FROM Employees ORDER BY EmployeeId ASC`);
    
    const dumpData = {
      managers: mgrResult.rows,
      employees: empResult.rows
    };
    
    const jsonStr = JSON.stringify(dumpData, null, 2);
    
    // Create Date stamp for filename. (YYYY-MM-dd_hh_mm_ss)
    const d = new Date();
    const pad = (n) => n.toString().padStart(2, '0');
    const timestamp = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}_${pad(d.getHours())}_${pad(d.getMinutes())}_${pad(d.getSeconds())}`;
    
    // Create an invisible anchor to trigger a download
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ManagerEmployeeDatabaseDump_${timestamp}.json`;
    document.body.appendChild(a);
    a.click();
    
    // Cleanup
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Database exported successfully.", "success");

  } catch(err) {
    console.error(err);
    showToast("Error exporting database", "error");
  }
});

// Utility: Load Database from JSON File
fileImport.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (event) => {
    try {
      const data = JSON.parse(event.target.result);
      
      // Basic validation for learning purposes
      if (!data.managers || !data.employees) {
        throw new Error("Invalid dump file format. Missing managers or employees array.");
      }
      
      // Before loading, we reset the db to ensure a clean state
      await db.query(`TRUNCATE TABLE Employees, Managers RESTART IDENTITY CASCADE`);
      
      // Insert all Managers
      // Because we want to retain the EXACT IDs from the JSON file, 
      // we must include 'ManagerId' in our insert.
      // SQL Server equivalent to IDENTITY_INSERT ON/OFF is handled slightly differently.
      // In Postgres, if you explicitly provide a value for a SERIAL column, it just accepts it.
      // We will loop standard parameterized inserts for simplicity.
      for (const mgr of data.managers) {
        await db.query(
          `INSERT INTO Managers (ManagerId, FirstName, LastName) VALUES ($1, $2, $3)`,
          [mgr.managerid, mgr.firstname, mgr.lastname]
        );
      }
      
      // Since we manually inserted IDs, we should update the Postgres sequences
      // so the next AUTO INCREMENT starts *after* the maximum ID we just manually inserted.
      // Similar functionally to DBCC CHECKIDENT RESEED in SQL Server after a data import.
      await db.query(`SELECT setval('managers_managerid_seq', (SELECT MAX(ManagerId) FROM Managers))`);

      // Insert all Employees
      for (const emp of data.employees) {
        await db.query(
          `INSERT INTO Employees (EmployeeId, FirstName, LastName, ManagerId) VALUES ($1, $2, $3, $4)`,
          [emp.employeeid, emp.firstname, emp.lastname, emp.managerid]
        );
      }
      await db.query(`SELECT setval('employees_employeeid_seq', (SELECT MAX(EmployeeId) FROM Employees))`);

      showToast("Database imported successfully.", "success");
      await renderAll();
      
    } catch(err) {
      console.error(err);
      showToast(`Import failed: ${err.message}`, "error");
    } finally {
     // Reset file input so we can select the same file again if needed
     fileImport.value = '';
    }
  };
  
  reader.readAsText(file);
});


// Boot the application
initDatabase();
