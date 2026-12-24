/**
 * The hands-on labs, as menus and lists show them. A lab's lessons are in its own
 * file, since this one is loaded on every page.
 */
import type { Course } from "./courses";

export type Lab = Pick<
  Course,
  "id" | "slug" | "title" | "promise" | "menu" | "status"
> & {
  /** Its lessons' ids, in order. */
  lessons: string[];
  /** A guess at a first time through, wrong tries included. */
  minutes: number;
};

export const robotLab: Lab = {
  id: "learn/robotics",
  slug: "robotics",
  title: "Robotics for Beginners: Build a Line Follower",
  promise:
    "Six short lessons in a 3D virtual lab. Learn what each part does, connect the wires, and get the robot round a track. No kit or coding needed.",
  menu: { label: "Robotics", note: "Build a line follower robot" },
  status: "live",
  lessons: ["robot", "led", "motor", "straight", "steer", "follow"],
  minutes: 20,
};

export const labs: Lab[] = [robotLab];
