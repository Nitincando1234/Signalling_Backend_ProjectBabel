import express from "express";
import { WebSocketServer } from "ws";
import { createRoom, createWebRTCTransport, createWorker, getRoom } from "./mediasoupmanager.js";

const app = express();

const server = app.listen(3000, () => 
    console.log("Server is running on port 3000")
);

const wss = new WebSocketServer({ server });
await createWorker();

wss.on(
    "connection", 
    (ws) => {
        console.log("New Client Connected");
        ws.on("message", async (msg) => {
            const data = JSON.parse(msg);
            const { type, roomId, role, dtlsParameters, rtpCapabilities } = data;

            switch(type) {
                case "create-room": {
                    const newRoomId = await createRoom();
                    ws.send(JSON.stringify({
                        type: "room-created", 
                        roomId: newRoomId
                    }));
                    break;
                }
                case "create-transport": {
                    const room = getRoom(roomId);
                    const { transport, params } = await createWebRTCTransport(room.router);
                    room.peers[role] = room.peers[role] || {};
                    room.peers[role].transport = transport;
                    ws.send(JSON.stringify({
                        type: "transport-created", 
                        params
                    }));
                    break;
                }
                case "connect-transport": {
                    const room = getRoom(roomId);
                    const peer = room.peers[role];
                    await peer.transport.connect({ dtlsParameters });
                    ws.send(JSON.stringify({
                        type: "transport-connected"
                    }));
                    break;
                }
                case "produce": {
                    const room = getRoom(roomId);
                    const peer = room.peers[role];
                    peer.producer = await peer.transport.produces({
                        kind: "audio", 
                        rtpParameters: data.rtpParameters
                    });
                    ws.send(JSON.stringify({ type: "produced" }));
                    break;
                }
                case "consume": {
                    const room = getRoom(roomId);
                    const producer = room.peers["publisher"].producer;
                    const peer = room.peers[role];

                    if(!producer) {
                        ws.send(JSON.stringify({ type: "error", 
                            meesage: "No producer found"
                         }))
                         return;
                    }

                    const consumer = await peer.transport.consume({
                        producerId: producer.id, 
                        rtpCapabilities
                    });

                    ws.send(JSON.stringify({
                        type: "consumed", 
                        params: {
                            id: consumer.id,
                            producerId: producer.id,
                            kind: consumer.kind,
                            rtpParameters: consumer.rtpParameters,
                        }
                    }));

                    break;
                }

            }
        });
    }
)