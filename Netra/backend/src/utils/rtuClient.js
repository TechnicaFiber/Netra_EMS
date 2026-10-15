// // const ModbusRTU = require("modbus-serial");

// // const client = new ModbusRTU();

// // async function connectRTU(com, baudRate) {
// //   if (!client.isOpen) {
// //     await client.connectRTUBuffered(com, { baudRate });
// //   }
// //   return client;
// // }

// // async function closeClient() {
// //   if (client.isOpen) {
// //     await client.close();
// //   }
// // }

// // module.exports = { client, connectRTU, closeClient };


// const ModbusRTU = require("modbus-serial");
// const { Mutex } = require("async-mutex");

// // Store clients per COM port
// const clients = {};
// const mutexes = {};

// /**
//  * Get or create a Modbus client for a COM port
//  */
// async function getClient(com, baudRate) {
//   if (!clients[com]) {
//     const client = new ModbusRTU();
//     await client.connectRTUBuffered(com, { baudRate });
//     clients[com] = client;
//     mutexes[com] = new Mutex();
//     console.log(`Connected to ${com} at baud ${baudRate}`);
//   }
//   return clients[com];
// }

// /**
//  * Run a Modbus operation safely (queued if same COM port)
//  */
// async function safeOperation(com, task) {
//   if (!mutexes[com]) {
//     throw new Error(`No client for ${com}. Did you call getClient first?`);
//   }
//   const release = await mutexes[com].acquire();
//   try {
//     return await task();
//   } finally {
//     release();
//   }
// }

// /**
//  * READ FUNCTIONS
//  */
// async function readHoldingRegisters(com, baudRate, slaveId, start, length) {
//   const client = await getClient(com, baudRate);
//   return safeOperation(com, async () => {
//     client.setID(slaveId);
//     return await client.readHoldingRegisters(start, length);
//   });
// }

// async function readInputRegisters(com, baudRate, slaveId, start, length) {
//   const client = await getClient(com, baudRate);
//   return safeOperation(com, async () => {
//     client.setID(slaveId);
//     return await client.readInputRegisters(start, length);
//   });
// }

// async function readDiscreteInputs(com, baudRate, slaveId, start, length) {
//   const client = await getClient(com, baudRate);
//   return safeOperation(com, async () => {
//     client.setID(slaveId);
//     return await client.readDiscreteInputs(start, length);
//   });
// }

// async function readCoils(com, baudRate, slaveId, start, length) {
//   const client = await getClient(com, baudRate);
//   return safeOperation(com, async () => {
//     client.setID(slaveId);
//     return await client.readCoils(start, length);
//   });
// }

// /**
//  * WRITE FUNCTIONS
//  */
// async function writeCoil(com, baudRate, slaveId, address, state) {
//   const client = await getClient(com, baudRate);
//   return safeOperation(com, async () => {
//     client.setID(slaveId);
//     return await client.writeCoil(address, state);
//   });
// }

// async function writeRegister(com, baudRate, slaveId, address, value) {
//   const client = await getClient(com, baudRate);
//   return safeOperation(com, async () => {
//     client.setID(slaveId);
//     return await client.writeRegister(address, value);
//   });
// }

// /**
//  * Close a client (optional cleanup)
//  */
// async function closeClient(com) {
//   if (clients[com] && clients[com].isOpen) {
//     await clients[com].close();
//     delete clients[com];
//     delete mutexes[com];
//     console.log(`Closed client on ${com}`);
//   }
// }

// module.exports = {
//   getClient,
//   readHoldingRegisters,
//   readInputRegisters,
//   readDiscreteInputs,
//   readCoils,
//   writeCoil,
//   writeRegister,
//   closeClient,
// };


// const ModbusRTU = require("modbus-serial");

// class RtuManager {
//   constructor() {
//     this.clients = new Map(); // comPort -> client
//     this.queues = new Map();  // comPort -> promise queue
//   }

//   async getClient(comPort, baudRate = 115200) {
//     if (!this.clients.has(comPort)) {
//       const client = new ModbusRTU();
//       await client.connectRTUBuffered(comPort, { baudRate });
//       client.setTimeout(3000);
//       this.clients.set(comPort, client);
//       this.queues.set(comPort, Promise.resolve());
//       console.log(`✅ Connected to ${comPort}`);
//     }
//     return this.clients.get(comPort);
//   }

//   async enqueue(comPort, fn) {
//     if (!this.queues.has(comPort)) {
//       this.queues.set(comPort, Promise.resolve());
//     }

//     // Chain the function into the queue for this port
//     const prev = this.queues.get(comPort);
//     const next = prev.then(() => fn()).catch((err) => {
//       console.error(` ${comPort} task failed:`, err.message);
//     });
//     this.queues.set(comPort, next);
//     return next;
//   }

//   async readRegisters(comPort, baudRate, slaveId, start, length, type = "holding") {
//     return this.enqueue(comPort, async () => {
//       const client = await this.getClient(comPort, baudRate);
//       client.setID(slaveId);

//       if (type === "discrete") {
//         return client.readDiscreteInputs(start, length);
//       } else if (type === "input") {
//         return client.readInputRegisters(start, length);
//       } else {
//         return client.readHoldingRegisters(start, length);
//       }
//     });
//   }

//   async writeCoil(comPort, baudRate, slaveId, address, value) {
//     return this.enqueue(comPort, async () => {
//       const client = await this.getClient(comPort, baudRate);
//       client.setID(slaveId);
//       return client.writeCoil(address, value);
//     });
//   }

//   async writeRegister(comPort, baudRate, slaveId, address, value) {
//     return this.enqueue(comPort, async () => {
//       const client = await this.getClient(comPort, baudRate);
//       client.setID(slaveId);
//       return client.writeRegister(address, value);
//     });
//   }

//   async closeAll() {
//     for (const [port, client] of this.clients.entries()) {
//       try {
//         await client.close();
//         console.log(`🔌 Closed ${port}`);
//       } catch {}
//     }
//     this.clients.clear();
//     this.queues.clear();
//   }
// }

// module.exports = new RtuManager();


const ModbusRTU = require("modbus-serial");

class RtuManager {
  constructor() {
    this.clients = new Map(); // comPort -> Modbus client
    this.queues = new Map();  // comPort -> promise chain
  }

  async getClient(comPort, baudRate = 115200) {
    if (!this.clients.has(comPort)) {
      const client = new ModbusRTU();
      await client.connectRTUBuffered(comPort, { baudRate });
      client.setTimeout(3000); // 3-second timeout per request
      this.clients.set(comPort, client);
      this.queues.set(comPort, Promise.resolve());
      console.log(` Connected to ${comPort}`);
    }
    return this.clients.get(comPort);
  }

  async enqueue(comPort, fn) {
    if (!this.queues.has(comPort)) {
      this.queues.set(comPort, Promise.resolve());
    }

    const prev = this.queues.get(comPort);
    const next = prev.then(fn).catch((err) => {
      console.error(` ${comPort} task failed:`, err.message);
    });

    this.queues.set(comPort, next);
    return next;
  }

  async readRegisters(comPort, baudRate, slaveId, start, length, type = "holding") {
    return this.enqueue(comPort, async () => {
      const client = await this.getClient(comPort, baudRate);
      client.setID(slaveId);

      try {
        let result;
        if (type === "discrete") {
          result = await client.readDiscreteInputs(start, length);
        } else if (type === "input") {
          result = await client.readInputRegisters(start, length);
        } else {
          result = await client.readHoldingRegisters(start, length);
        }

        if (!result || !result.data) {
          console.warn(` No data from ${comPort} (slave ${slaveId})`);
          return null;
        }

        return result;
      } catch (err) {
        throw new Error(`${comPort} read failed: ${err.message}`);
      }
    });
  }

  async writeCoil(comPort, baudRate, slaveId, address, value) {
    return this.enqueue(comPort, async () => {
      const client = await this.getClient(comPort, baudRate);
      client.setID(slaveId);
      return client.writeCoil(address, value);
    });
  }

  async writeRegisters(comPort, baudRate, slaveId, address, values) {
    return this.enqueue(comPort, async () => {
      const client = await this.getClient(comPort, baudRate);
      client.setID(slaveId);
      await client.writeRegisters(address, values);
    });
  }

  async closeAll() {
    for (const [port, client] of this.clients.entries()) {
      try {
        await client.close();
        console.log(` Closed ${port}`);
      } catch (err) {
        console.warn(` Error closing ${port}: ${err.message}`);
      }
    }
    this.clients.clear();
    this.queues.clear();
  }
}

module.exports = new RtuManager();
