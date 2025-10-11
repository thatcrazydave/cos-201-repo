import java.util.Scanner;
public class score {
  public static void main(String[] args){
    Scanner input = new Scanner(System.in);
    System.out.println("Whats your name?");
    String name = input.next();

    System.out.println("How many scores do you want to enter:");
    int Numscore = input.nextInt();

     double total = 0;

     for (int i=1; i<=Numscore; i++){
      int score = input.nextInt();
       total +=score;
     }
     System.out.println("Hello  " +name);
     System.out.println("Your total is:" +total);
     System.out.println("Your average score is:" +total/+Numscore);
     input.close();
  }
}
