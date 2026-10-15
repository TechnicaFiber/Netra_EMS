const Modbus = require("modbus-serial");
const Temperature = require("../models/Temperature");
// const { deleteoldtemperaturedata, systemstate } = require("../manager/dtsManager");
const Dts = require("../../src/models/dts");
const socketManager = require('../socket/socketManager');
let data1= '';

const count = 10;
const NUM_REGISTERS_PER_ZONE = 3; 
const START_REGISTER_ADDRESS = 0; 

let isFetching = false; 


async function readHoldingRegisters(config) {
    // for (const config of allDtsjson) {
      try {
        const data = await new Promise((resolve, reject) => {
            const modbusClient = new Modbus();
 console.log(config.ipAddress,'config.ipAddress--------');
console.log(config.port,"config.port--------------");
          modbusClient.connectTCP(config.ipAddress, { port: config.port }, (err) => {
            if (err) {
              reject(err);
            } else {
                console.log(START_REGISTER_ADDRESS,'START_REGISTER_ADDRESS--------');
                console.log(config.channelCount*2+1, "config.channelCount*2+1------");
              modbusClient.readHoldingRegisters(START_REGISTER_ADDRESS, config.channelCount*2+1, (err, data) => {
                if (err) {
                  reject(err);
                } else {
                  resolve(data.data);
                }
                modbusClient.close();
              });
            }
          });
        });
        return data; 
      } catch (error) {
        console.error(`Error fetching data from ${config.ipAddress}:${config.port}:`, error);
      }
    // }
    throw new Error('Failed to fetch data from all configurations');
  }
  


async function fetchDataFromDTS() {
  if (isFetching) {
    console.log("Data fetching is already in progress.");
    return;
  }
  isFetching = true;
  try {
    //  const currentDate = new Date();

    //    const currentHour = currentDate.getHours();
    //    const nextHour = (currentHour === 24) ? 0 : currentHour + 1;
    //    const nextFetchTime = new Date();
    //    nextFetchTime.setHours(nextHour, 0, 0, 0);
    //     const nextdelay = nextFetchTime - currentDate;
    //     setTimeout(fetchDataFromDTS, nextdelay);
    // if (currentHour === 24){
    //     deleteoldtemperaturedata()
    // }

    const allDts = await Dts.findAll({
      where: { isDeleted: false,"connectionType" : "Ethernet"},
      attributes: ["ipAddress", "port"],
    });
    const allDtsjson = allDts.map((dts) => dts.toJSON());
console.log(allDtsjson,'-----');
    for (const config of allDtsjson) {
      const data = await readHoldingRegisters(config);
      console.log(`Received data from ${config.ipAddress}:${config.port}:`, data);

      
      for (let i = 0; i < data.length; i += NUM_REGISTERS_PER_ZONE) {
        const zoneId = i / NUM_REGISTERS_PER_ZONE + 1; 
        const ipAddress = config.ipAddress;
        const port = config.port;
console.log(ipAddress,'ip------');
console.log(port,'port-------');
       
        const zoneData = data.slice(i, i + NUM_REGISTERS_PER_ZONE);

  
        await Temperature.create({
          ipAddress,
          port,
          zone_id: zoneId,
          maximum_value: zoneData[0],
          temperature_rate_value: zoneData[1],
          deviation_value: zoneData[2],
        });
      }
    }
  } catch (error) {
    console.log("Error in fetching data from DTS:", error);
  } finally {
    isFetching = false;
  }
}

// async function checksystemstates() {
//   if (isFetching) {
//     console.log("Data fetching is already in progress.");
//     return;
//   }
//   isFetching = true;
//   try {
//     const allDts = await Dts.findAll({
//         where: { isDeleted: false,"connectionType" : "Ethernet"},
//         attributes: ["ipAddress", "port",'channelCount'],
//       });
//       const allDtsjson = allDts.map((dts) => dts.toJSON());
//   console.log(allDtsjson,'-----');
//   const dtsData = [];
//     for (const config of allDtsjson) {
//       const data = await readHoldingRegisters(config);
//       console.log(`Received data from ${config.ipAddress}:${config.port}:`, data);

//       const systemState = data[0];
//       console.log('System State:', systemState);

 
//       const count = config.channelCount;

//       const fiberBreakStates = data.slice(1, count + 1);
//       console.log('Fiber Break States:', fiberBreakStates);

//       const alarmTriggeredValues = data.slice(count + 1);
//       console.log('Alarm Triggered Values:', alarmTriggeredValues);
//       const dtsInfo = {
//         ipAddress: config.ipAddress,
//         systemState,
//         fiberBreakStates,
//         alarmTriggeredValues,
//       };

//       dtsData.push(dtsInfo)

//     }
//   } catch (error) {
//     console.log("Error in fetching data from DTS:", error);
//   } finally {
//     isFetching = false;
//   }
// }

 function checksystemstates1(){
  // setInterval(() => {
  //   checksystemstates(data);
  // }, 10000)
  setInterval(checksystemstates,10000)
 }

async function checksystemstates(data){
data1 = data

  // if (isFetching) {
  //   console.log("Data fetching is already in progress.");
  //   return;
  // }
  // isFetching = true;
  try {
  const dtsData = [];
    for (const config of data1) {
      console.log(config,'config--------');
      const data = await readHoldingRegisters(config);
      console.log(`Received data from ${config.ipAddress}:${config.port}:`, data);

      const systemState = data[0];
      console.log('System State:', systemState);

 
      const count = config.channelCount;

      const fiberBreakStates = data.slice(1, count + 1);
      console.log('Fiber Break States:', fiberBreakStates);

      const alarmTriggeredValues = data.slice(count + 1);
      console.log('Alarm Triggered Values:', alarmTriggeredValues);
      const dtsInfo = {
        ipAddress: config.ipAddress,
        systemState,
        fiberBreakStates,
        alarmTriggeredValues,
      };

      dtsData.push(dtsInfo)

    }
    socketManager.emitSystemstateResponse(dtsData);
  } catch (error) {
    console.log("Error in fetching data from DTS:", error);
  } 
  // finally {
  //   isFetching = false;
  // }
}

// const currentDate = new Date();
// const currentHour = currentDate.getHours();
// const nextHour = (currentHour === 24) ? 0 : currentHour + 1;
// const nextFetchTime = new Date();
// nextFetchTime.setHours(nextHour, 0, 0, 0);
// const initialDelay = nextFetchTime - currentDate;
// Call the fetchDataFromDTS function initially and then at regular intervals
// fetchDataFromDTS();
// setInterval(fetchDataFromDTS, 10000); // Fetch data every hour (3600000 milliseconds)
//setTimeout(fetchDataFromDTS, initialDelay);
  //  setInterval(checksystemstates,10000)
   module.exports = {checksystemstates,checksystemstates1}
