import * as mediasoup from "mediasoup";
import { v4 as uuid } from "uuid";

const workers = [];
const rooms = new Map();

export async function createWorker() {
    const worker = await mediasoup.createWorker();

    worker.on("died", () => {
        console.error("mediasoup worker died, exiting in 2s...");
        setTimeout(() => process.exit(1), 2000);
    });
    workers.push(worker);

    console.log(`Worker PID: ${worker.pid} created !`);
    return worker;
}

function getWorker() {
    return workers[Math.floor(Math.random() * workers.length)];
}

export async function createRoom() {
    const worker = getWorker();
    const router = await worker.createRouter({
        mediaCodes: [
            {
                kind: "audio", 
                mimeType: "audio/opus", 
                clockRate: 48000, 
                channels: 1,
        }]
    });

    const roomId = uuid();
    roomId.set(roomId, { router, peers: {} });
    console.log(`Room ${roomId} created !`);
    return roomId;

}

export function getRoom(roomId) {
    return rooms.get(roomId);
}

export async function createWebRTCTransport(router) {
    const transport = await router.createWebRtcTransport({
        listenIps: [{ ip: "0.0.0.0", announcedIp: "127.0.0.1" }],
        enableUdp: true,
        enableTcp: true,
        preferUdp: true,
    });

    return {
        transport, 
        params: {
            id: transport.id, 
            iceParameters: transport.iceParameters, 
            iceCandidates: transport.iceCandidates, 
            dtlsParameters: transport.dtlsParameters,
        }
    };
}