// send-otp.dto.ts
import { IsPhoneNumber, IsNotEmpty } from 'class-validator';

export class SendOtpDto {
  @IsNotEmpty()
  @IsPhoneNumber()
  phone: string;
}
