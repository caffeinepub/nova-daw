import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export type Time = bigint;
export interface Track {
    id: bigint;
    muted: boolean;
    soloed: boolean;
    trackType: TrackType;
    name: string;
    color: string;
    volume: bigint;
    projectId: bigint;
    orderIndex: bigint;
}
export interface Project {
    id: bigint;
    bpm: bigint;
    key: string;
    timeSignature: string;
    name: string;
    createdAt: Time;
}
export interface Clip {
    id: bigint;
    lengthBars: bigint;
    startBar: bigint;
    clipType: ClipType;
    trackId: bigint;
    clipLabel: string;
}
export enum ClipType {
    audio = "audio",
    midi = "midi"
}
export interface backendInterface {
    createClip(trackId: bigint, startBar: bigint, lengthBars: bigint, clipLabel: string, clipType: ClipType): Promise<bigint>;
    createProject(name: string, bpm: bigint, timeSignature: string, key: string): Promise<bigint>;
    createTrack(projectId: bigint, name: string, color: string, trackType: TrackType): Promise<bigint>;
    deleteClip(id: bigint): Promise<void>;
    deleteProject(id: bigint): Promise<void>;
    deleteTrack(id: bigint): Promise<void>;
    getAllProjects(): Promise<Array<Project>>;
    getClip(id: bigint): Promise<Clip>;
    getClipsByTrack(trackId: bigint): Promise<Array<Clip>>;
    getProject(id: bigint): Promise<Project>;
    getTrack(id: bigint): Promise<Track>;
    getTracksByProject(projectId: bigint): Promise<Array<Track>>;
    seedDemoData(): Promise<void>;
    updateClip(id: bigint, startBar: bigint, lengthBars: bigint, clipLabel: string, clipType: ClipType): Promise<void>;
    updateProject(id: bigint, name: string, bpm: bigint, timeSignature: string, key: string): Promise<void>;
    updateTrack(id: bigint, name: string, color: string, volume: bigint): Promise<void>;
}
