use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

declare_id!("D3xSwap111111111111111111111111111111111");

#[program]
pub mod d3x_swap {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>, fee_recipient: Pubkey) -> Result<()> {
        let swap = &mut ctx.accounts.swap;
        swap.fee_recipient = fee_recipient;
        swap.fee_bps = 40; // 0.4%
        swap.total_swaps = 0;
        swap.total_volume = 0;
        swap.bump = ctx.bumps.swap;
        Ok(())
    }

    pub fn swap(
        ctx: Context<Swap>,
        amount_in: u64,
        min_amount_out: u64,
    ) -> Result<()> {
        let swap = &mut ctx.accounts.swap;
        
        require!(amount_in > 0, ErrorCode::InvalidAmount);
        require!(min_amount_out > 0, ErrorCode::InvalidAmount);

        // Transfer input tokens from user to swap
        let cpi_accounts = Transfer {
            from: ctx.accounts.user_token_in.to_account_info(),
            to: ctx.accounts.swap_token_in.to_account_info(),
            authority: ctx.accounts.user.to_account_info(),
        };
        let cpi_program = ctx.accounts.token_program.to_account_info();
        let cpi_ctx = CpiContext::new(cpi_program, cpi_accounts);
        token::transfer(cpi_ctx, amount_in)?;

        // Calculate swap amount
        let amount_out = calculate_swap_amount(
            ctx.accounts.swap_token_in.amount,
            ctx.accounts.swap_token_out.amount,
            amount_in,
        )?;

        require!(amount_out >= min_amount_out, ErrorCode::SlippageTooHigh);
        require!(
            ctx.accounts.swap_token_out.amount >= amount_out,
            ErrorCode::InsufficientLiquidity
        );

        // Calculate fee
        let fee = (amount_out as u128 * swap.fee_bps as u128 / 10000) as u64;
        let amount_out_after_fee = amount_out.checked_sub(fee).ok_or(ErrorCode::MathError)?;

        // Transfer output tokens to user
        let seeds = &[
            b"swap",
            &[swap.bump],
        ];
        let signer = &[&seeds[..]];
        let cpi_accounts = Transfer {
            from: ctx.accounts.swap_token_out.to_account_info(),
            to: ctx.accounts.user_token_out.to_account_info(),
            authority: ctx.accounts.swap.to_account_info(),
        };
        let cpi_program = ctx.accounts.token_program.to_account_info();
        let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts, signer);
        token::transfer(cpi_ctx, amount_out_after_fee)?;

        // Transfer fee to fee recipient
        if fee > 0 {
            let cpi_accounts = Transfer {
                from: ctx.accounts.swap_token_out.to_account_info(),
                to: ctx.accounts.fee_token_account.to_account_info(),
                authority: ctx.accounts.swap.to_account_info(),
            };
            let cpi_program = ctx.accounts.token_program.to_account_info();
            let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts, signer);
            token::transfer(cpi_ctx, fee)?;
        }

        swap.total_swaps = swap.total_swaps.checked_add(1).ok_or(ErrorCode::MathError)?;
        swap.total_volume = swap.total_volume.checked_add(amount_in).ok_or(ErrorCode::MathError)?;

        emit!(SwapEvent {
            user: ctx.accounts.user.key(),
            amount_in,
            amount_out: amount_out_after_fee,
            fee,
        });

        Ok(())
    }

    pub fn get_quote(ctx: Context<Quote>, amount_in: u64) -> Result<u64> {
        calculate_swap_amount(
            ctx.accounts.swap_token_in.amount,
            ctx.accounts.swap_token_out.amount,
            amount_in,
        )
    }

    pub fn set_fee_recipient(ctx: Context<SetFeeRecipient>, new_recipient: Pubkey) -> Result<()> {
        require!(ctx.accounts.admin.key() == ctx.accounts.swap.fee_recipient, ErrorCode::Unauthorized);
        ctx.accounts.swap.fee_recipient = new_recipient;
        Ok(())
    }

    fn calculate_swap_amount(
        reserve_in: u64,
        reserve_out: u64,
        amount_in: u64,
    ) -> Result<u64> {
        require!(reserve_in > 0 && reserve_out > 0, ErrorCode::InsufficientReserves);
        
        // Constant product: (x + dx) * (y - dy) = x * y
        // dy = (y * dx) / (x + dx)
        let numerator = (reserve_out as u128)
            .checked_mul(amount_in as u128)
            .ok_or(ErrorCode::MathError)?;
        let denominator = (reserve_in as u128)
            .checked_add(amount_in as u128)
            .ok_or(ErrorCode::MathError)?;
        
        Ok((numerator.checked_div(denominator).ok_or(ErrorCode::MathError)?) as u64)
    }
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(
        init,
        payer = admin,
        space = 8 + Swap::LEN,
        seeds = [b"swap"],
        bump
    )]
    pub swap: Account<'info, Swap>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Swap<'info> {
    #[account(
        seeds = [b"swap"],
        bump = swap.bump
    )]
    pub swap: Account<'info, Swap>,
    #[account(mut)]
    pub user: Signer<'info>,
    #[account(mut)]
    pub user_token_in: Account<'info, TokenAccount>,
    #[account(mut)]
    pub swap_token_in: Account<'info, TokenAccount>,
    #[account(mut)]
    pub swap_token_out: Account<'info, TokenAccount>,
    #[account(mut)]
    pub user_token_out: Account<'info, TokenAccount>,
    #[account(mut)]
    pub fee_token_account: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Quote<'info> {
    #[account(
        seeds = [b"swap"],
        bump = swap.bump
    )]
    pub swap: Account<'info, Swap>,
    pub swap_token_in: Account<'info, TokenAccount>,
    pub swap_token_out: Account<'info, TokenAccount>,
}

#[derive(Accounts)]
pub struct SetFeeRecipient<'info> {
    #[account(
        seeds = [b"swap"],
        bump = swap.bump,
        mut
    )]
    pub swap: Account<'info, Swap>,
    pub admin: Signer<'info>,
}

#[account]
pub struct Swap {
    pub fee_recipient: Pubkey,
    pub fee_bps: u16,
    pub total_swaps: u64,
    pub total_volume: u64,
    pub bump: u8,
}

impl Swap {
    pub const LEN: usize = 32 + 2 + 8 + 8 + 1;
}

#[event]
pub struct SwapEvent {
    pub user: Pubkey,
    pub amount_in: u64,
    pub amount_out: u64,
    pub fee: u64,
}

#[error_code]
pub enum ErrorCode {
    #[msg("Invalid amount")]
    InvalidAmount,
    #[msg("Slippage too high")]
    SlippageTooHigh,
    #[msg("Insufficient liquidity")]
    InsufficientLiquidity,
    #[msg("Insufficient reserves")]
    InsufficientReserves,
    #[msg("Math error")]
    MathError,
    #[msg("Unauthorized")]
    Unauthorized,
}

