 import java.util.Scanner;
 public class kkk {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);

        System.out.println("How many scored do you want to enter");
        int numScores = input.nextInt();

        double total = 0;
        System.out.println("Enter" + numScores + "scores:");
        for (int i=1; i<= numScores; i++) {
            int score = input.nextInt();
            total +=score;
        }
        System.out.println("total score: "+total);
        System.out.print("Average score: "+total/5);
        input.close();
        }
}