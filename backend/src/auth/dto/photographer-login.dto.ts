import { IsNotEmpty, IsString, Matches, MinLength } from 'class-validator';

export class PhotographerLoginDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+?[0-9]{10,15}$/, { message: 'Enter a valid mobile number (10–15 digits)' })
  phone: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password: string;
}
