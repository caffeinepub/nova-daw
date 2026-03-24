import Map "mo:core/Map";
import Set "mo:core/Set";
import Text "mo:core/Text";
import Time "mo:core/Time";
import Nat "mo:core/Nat";
import Array "mo:core/Array";
import Runtime "mo:core/Runtime";
import Order "mo:core/Order";

actor {
  type Project = {
    id : Nat;
    name : Text;
    bpm : Nat;
    timeSignature : Text;
    key : Text;
    createdAt : Time.Time;
  };

  module Project {
    public func compare(p1 : Project, p2 : Project) : Order.Order {
      Nat.compare(p1.id, p2.id);
    };
  };

  type Track = {
    id : Nat;
    projectId : Nat;
    name : Text;
    color : Text;
    trackType : TrackType;
    muted : Bool;
    soloed : Bool;
    volume : Nat;
    orderIndex : Nat;
  };

  module Track {
    public func compare(t1 : Track, t2 : Track) : Order.Order {
      Nat.compare(t1.orderIndex, t2.orderIndex);
    };
  };

  module TrackMap {
    public func compareByProjectId(t1 : Track, t2 : Track) : Order.Order {
      switch (Nat.compare(t1.projectId, t2.projectId)) {
        case (#equal) { Nat.compare(t1.orderIndex, t2.orderIndex) };
        case (other) { other };
      };
    };
  };

  type Clip = {
    id : Nat;
    trackId : Nat;
    startBar : Nat;
    lengthBars : Nat;
    clipLabel : Text;
    clipType : ClipType;
  };

  module Clip {
    public func compare(c1 : Clip, c2 : Clip) : Order.Order {
      Nat.compare(c1.startBar, c2.startBar);
    };
  };

  module ClipMap {
    public func compareByTrackId(c1 : Clip, c2 : Clip) : Order.Order {
      switch (Nat.compare(c1.trackId, c2.trackId)) {
        case (#equal) { Nat.compare(c1.id, c2.id) };
        case (other) { other };
      };
    };
  };

  type TrackType = {
    #audio;
    #midi;
  };

  type ClipType = {
    #audio;
    #midi;
  };

  let projects = Map.empty<Nat, Project>();
  let tracks = Map.empty<Nat, Track>();
  let clips = Map.empty<Nat, Clip>();

  var nextProjectId = 1;
  var nextTrackId = 1;
  var nextClipId = 1;

  let seeded : Set.Set<Nat> = Set.empty();

  public shared ({ caller }) func seedDemoData() : async () {
    if (seeded.contains(nextProjectId)) {
      return;
    };

    let projectId = nextProjectId;
    nextProjectId += 1;

    let project : Project = {
      id = projectId;
      name = "Nebula Beat Alpha";
      bpm = 120;
      timeSignature = "4/4";
      key = "C Major";
      createdAt = Time.now();
    };
    projects.add(projectId, project);

    let tracksData = [
      ("Kick", "#26C6DA", #audio),
      ("Snare", "#FF6B5A", #audio),
      ("Hi-Hat", "#A78BFA", #audio),
      ("Bass", "#FFB547", #audio),
      ("Synth", "#7C6BFF", #midi),
      ("Chords", "#20D3A7", #midi),
    ];

    for ((name, color, trackType) in tracksData.values()) {
      let trackId = nextTrackId;
      nextTrackId += 1;

      let track : Track = {
        id = trackId;
        projectId;
        name;
        color;
        trackType;
        muted = false;
        soloed = false;
        volume = 80;
        orderIndex = trackId;
      };
      tracks.add(trackId, track);

      let clip : Clip = {
        id = nextClipId;
        trackId;
        startBar = 1;
        lengthBars = 8;
        clipLabel = name # " Loop";
        clipType = switch (trackType) {
          case (#audio) { #audio };
          case (#midi) { #midi };
        };
      };
      clips.add(nextClipId, clip);
      nextClipId += 1;
    };
    seeded.add(projectId);
  };

  public shared ({ caller }) func createProject(name : Text, bpm : Nat, timeSignature : Text, key : Text) : async Nat {
    let id = nextProjectId;
    nextProjectId += 1;

    let project : Project = {
      id;
      name;
      bpm;
      timeSignature;
      key;
      createdAt = Time.now();
    };
    projects.add(id, project);
    id;
  };

  public query ({ caller }) func getProject(id : Nat) : async Project {
    switch (projects.get(id)) {
      case (null) { Runtime.trap("Project not found") };
      case (?p) { p };
    };
  };

  public query ({ caller }) func getAllProjects() : async [Project] {
    projects.values().toArray().sort();
  };

  public shared ({ caller }) func updateProject(id : Nat, name : Text, bpm : Nat, timeSignature : Text, key : Text) : async () {
    switch (projects.get(id)) {
      case (null) { Runtime.trap("Project not found") };
      case (?project) {
        let updated : Project = {
          id;
          name;
          bpm;
          timeSignature;
          key;
          createdAt = project.createdAt;
        };
        projects.add(id, updated);
      };
    };
  };

  public shared ({ caller }) func deleteProject(id : Nat) : async () {
    if (not projects.containsKey(id)) { Runtime.trap("Project does not exist") };
    projects.remove(id);

    let trackIdsToRemove = tracks.values().toArray().filter(func(t) { t.projectId == id }).map(func(t) { t.id });
    for (trackId in trackIdsToRemove.values()) {
      tracks.remove(trackId);
      let clipIdsToRemove = clips.values().toArray().filter(func(c) { c.trackId == trackId }).map(func(c) { c.id });
      for (clipId in clipIdsToRemove.values()) {
        clips.remove(clipId);
      };
    };
  };

  public shared ({ caller }) func createTrack(projectId : Nat, name : Text, color : Text, trackType : TrackType) : async Nat {
    if (not projects.containsKey(projectId)) { Runtime.trap("Project does not exist") };
    let id = nextTrackId;
    nextTrackId += 1;
    let orderIndex = tracks.values().toArray().filter(func(t) { t.projectId == projectId }).size();
    let track : Track = {
      id;
      projectId;
      name;
      color;
      trackType;
      muted = false;
      soloed = false;
      volume = 80;
      orderIndex;
    };
    tracks.add(id, track);
    id;
  };

  public query ({ caller }) func getTrack(id : Nat) : async Track {
    switch (tracks.get(id)) {
      case (null) { Runtime.trap("Track not found") };
      case (?t) { t };
    };
  };

  public query ({ caller }) func getTracksByProject(projectId : Nat) : async [Track] {
    tracks.values().toArray().filter(func(t) { t.projectId == projectId }).sort();
  };

  public shared ({ caller }) func updateTrack(id : Nat, name : Text, color : Text, volume : Nat) : async () {
    switch (tracks.get(id)) {
      case (null) { Runtime.trap("Track not found") };
      case (?track) {
        let updated : Track = {
          id;
          projectId = track.projectId;
          name;
          color;
          trackType = track.trackType;
          muted = track.muted;
          soloed = track.soloed;
          volume;
          orderIndex = track.orderIndex;
        };
        tracks.add(id, updated);
      };
    };
  };

  public shared ({ caller }) func deleteTrack(id : Nat) : async () {
    if (not tracks.containsKey(id)) { Runtime.trap("Track does not exist") };
    tracks.remove(id);
    let clipIdsToRemove = clips.values().toArray().filter(func(c) { c.trackId == id }).map(func(c) { c.id });
    for (clipId in clipIdsToRemove.values()) {
      clips.remove(clipId);
    };
  };

  public shared ({ caller }) func createClip(trackId : Nat, startBar : Nat, lengthBars : Nat, clipLabel : Text, clipType : ClipType) : async Nat {
    switch (tracks.get(trackId)) {
      case (null) { Runtime.trap("Track does not exist") };
      case (?track) {
        let id = nextClipId;
        nextClipId += 1;
        let clip : Clip = {
          id;
          trackId;
          startBar;
          lengthBars;
          clipLabel;
          clipType;
        };
        clips.add(id, clip);
        id;
      };
    };
  };

  public query ({ caller }) func getClip(id : Nat) : async Clip {
    switch (clips.get(id)) {
      case (null) { Runtime.trap("Clip not found") };
      case (?c) { c };
    };
  };

  public query ({ caller }) func getClipsByTrack(trackId : Nat) : async [Clip] {
    clips.values().toArray().filter(func(c) { c.trackId == trackId }).sort();
  };

  public shared ({ caller }) func updateClip(id : Nat, startBar : Nat, lengthBars : Nat, clipLabel : Text, clipType : ClipType) : async () {
    switch (clips.get(id)) {
      case (null) { Runtime.trap("Clip not found") };
      case (?clip) {
        let updated : Clip = {
          id;
          trackId = clip.trackId;
          startBar;
          lengthBars;
          clipLabel;
          clipType;
        };
        clips.add(id, updated);
      };
    };
  };

  public shared ({ caller }) func deleteClip(id : Nat) : async () {
    if (not clips.containsKey(id)) { Runtime.trap("Clip does not exist") };
    clips.remove(id);
  };
};
