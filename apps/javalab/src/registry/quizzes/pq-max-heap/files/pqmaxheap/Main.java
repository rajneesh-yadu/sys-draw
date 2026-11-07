package pqmaxheap;

import java.util.Comparator;
import java.util.PriorityQueue;

record Job(String name, int priority) {}

public class Main {
    public static void main(String[] args) {
        PriorityQueue<Job> jobs = new PriorityQueue<>(
                Comparator.comparingInt(Job::priority).reversed());
        jobs.add(new Job("backup", 1));
        jobs.add(new Job("deploy", 5));
        jobs.add(new Job("email", 3));
        System.out.println(jobs.poll().name() + " " + jobs.peek().name());
    }
}
