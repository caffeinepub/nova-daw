import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Clip, Project, Track } from "../backend";
import { useActor } from "./useActor";

export interface DAWData {
  project: Project;
  tracks: Track[];
  clipsByTrackId: Map<string, Clip[]>;
}

export function useDAWData() {
  const { actor, isFetching } = useActor();
  const queryClient = useQueryClient();

  const seedMutation = useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("No actor");
      await actor.seedDemoData();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["daw-data"] });
    },
  });

  const dataQuery = useQuery<DAWData | null>({
    queryKey: ["daw-data"],
    queryFn: async () => {
      if (!actor) return null;

      const projects = await actor.getAllProjects();
      if (!projects.length) return null;

      const project = projects[0];
      const tracks = await actor.getTracksByProject(project.id);

      const sortedTracks = [...tracks].sort(
        (a, b) => Number(a.orderIndex) - Number(b.orderIndex),
      );

      const clipsArrays = await Promise.all(
        sortedTracks.map((t) => actor.getClipsByTrack(t.id)),
      );

      const clipsByTrackId = new Map<string, Clip[]>();
      sortedTracks.forEach((track, i) => {
        clipsByTrackId.set(track.id.toString(), clipsArrays[i]);
      });

      return { project, tracks: sortedTracks, clipsByTrackId };
    },
    enabled: !!actor && !isFetching,
  });

  return { dataQuery, seedMutation };
}
