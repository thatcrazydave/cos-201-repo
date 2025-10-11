import java.util.Scanner;
public class mad {
  public static void main(String[] args){
    Scanner input = new Scanner(System.in);
    System.out.println("// WELCOME TO CHURCH //");

    System.out.println("Whats your name?");
    String name = input.next();
     
    System.out.println("Whats your level?");
    String level = input.next();

    System.out.println("Whats your gpa?");
    double grade = input.nextDouble();
    
    if (grade >= 3.5) {
      System.out.println("What's your matric number?");
      String Matnum = input.next();
      System.out.println("Dear " +name+ " " +Matnum+ " " + "In " +level+ "With a grade of "+grade);
      // System.out.println(name+ "Your doing well");

    }else if(grade <= 3.0) {
      System.out.println("do you have any plans?");
      System.out.println("True or False?");
      Boolean decide = input.nextBoolean();
      if (decide = true) {
        System.out.println("Then follow it");
      }else{
        System.out.println("Your a fool");
      }
      input.close();
    } else{
      System.out.println("GET OUT OF HERE");
    }
  }
}
