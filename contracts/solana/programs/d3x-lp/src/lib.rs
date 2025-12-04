use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

declare_id!("D3xLP1111111111111111111111111111111111");

#[program]
pub mod d3x_lp {
    use super::*;

    pub fn initialize(
        ctx: Context<Initialize>,
        token_a: Pubkey,
        token_b: Pubkey,
    ) -> Result<()> {
        let lp = &mut ctx.accounts.lp;
        lp.token_a = token_a;
        lp.token_b = token_b;
        lp.reserve_a = 0;
        lp.reserve_b = 0;
        lp.total_lps = 0;
        lp.total_liquidity = 0;
        lp.bump = ctx.bumps.lp;
        Ok(())
    }

    pub fn add_liquidity(
        ctx: Context<AddLiquidity>,
        amount_a: u64,
        amount_b: u64,
        min_lp: u64,
    ) -> Result<()> {
        let lp = &mut ctx.accounts.lp;
        
        require!(amount_a > 0 && amount_b > 0, ErrorCode::InvalidAmount);

        // Transfer tokens from user
        let seeds = &[b"lp", &[lp.bump]];
        let signer = &[&seeds[..]];

        let cpi_accounts_a = Transfer {
            from: ctx.accounts.user_token_a.to_account_info(),
            to: ctx.accounts.lp_token_a.to_account_info(),
            authority: ctx.accounts.user.to_account_info(),
        };
        let cpi_program = ctx.accounts.token_program.to_account_info();
        let cpi_ctx = CpiContext::new(cpi_program, cpi_accounts_a);
        token::transfer(cpi_ctx, amount_a)?;

        let cpi_accounts_b = Transfer {
            from: ctx.accounts.user_token_b.to_account_info(),
            to: ctx.accounts.lp_token_b.to_account_info(),
            authority: ctx.accounts.user.to_account_info(),
        };
        let cpi_program = ctx.accounts.token_program.to_account_info();
        let cpi_ctx = CpiContext::new(cpi_program, cpi_accounts_b);
        token::transfer(cpi_ctx, amount_b)?;

        // Calculate LP tokens
        let lp_amount = if ctx.accounts.lp_mint.supply == 0 {
            // First liquidity
            sqrt_u64(amount_a.checked_mul(amount_b).ok_or(ErrorCode::MathError)?)
        } else {
            let lp_from_a = (ctx.accounts.lp_mint.supply as u128)
                .checked_mul(amount_a as u128)
                .ok_or(ErrorCode::MathError)?
                .checked_div(lp.reserve_a as u128)
                .ok_or(ErrorCode::MathError)?;
            let lp_from_b = (ctx.accounts.lp_mint.supply as u128)
                .checked_mul(amount_b as u128)
                .ok_or(ErrorCode::MathError)?
                .checked_div(lp.reserve_b as u128)
                .ok_or(ErrorCode::MathError)?;
            if lp_from_a < lp_from_b {
                lp_from_a as u64
            } else {
                lp_from_b as u64
            }
        };

        require!(lp_amount >= min_lp, ErrorCode::SlippageTooHigh);
        require!(lp_amount > 0, ErrorCode::InvalidAmount);

        // Update reserves
        lp.reserve_a = lp.reserve_a.checked_add(amount_a).ok_or(ErrorCode::MathError)?;
        lp.reserve_b = lp.reserve_b.checked_add(amount_b).ok_or(ErrorCode::MathError)?;

        // Mint LP tokens
        anchor_spl::token::mint_to(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                anchor_spl::token::MintTo {
                    mint: ctx.accounts.lp_mint.to_account_info(),
                    to: ctx.accounts.user_lp_token.to_account_info(),
                    authority: ctx.accounts.lp.to_account_info(),
                },
                signer,
            ),
            lp_amount,
        )?;

        lp.total_lps = lp.total_lps.checked_add(1).ok_or(ErrorCode::MathError)?;
        lp.total_liquidity = lp.total_liquidity
            .checked_add(amount_a)
            .ok_or(ErrorCode::MathError)?
            .checked_add(amount_b)
            .ok_or(ErrorCode::MathError)?;

        emit!(LiquidityAddedEvent {
            provider: ctx.accounts.user.key(),
            amount_a,
            amount_b,
            lp_tokens: lp_amount,
        });

        Ok(())
    }

    pub fn remove_liquidity(
        ctx: Context<RemoveLiquidity>,
        lp_amount: u64,
        min_amount_a: u64,
        min_amount_b: u64,
    ) -> Result<()> {
        let lp = &mut ctx.accounts.lp;
        
        require!(lp_amount > 0, ErrorCode::InvalidAmount);

        let total_supply = ctx.accounts.lp_mint.supply;
        let amount_a = (lp.reserve_a as u128)
            .checked_mul(lp_amount as u128)
            .ok_or(ErrorCode::MathError)?
            .checked_div(total_supply as u128)
            .ok_or(ErrorCode::MathError)? as u64;
        let amount_b = (lp.reserve_b as u128)
            .checked_mul(lp_amount as u128)
            .ok_or(ErrorCode::MathError)?
            .checked_div(total_supply as u128)
            .ok_or(ErrorCode::MathError)? as u64;

        require!(
            amount_a >= min_amount_a && amount_b >= min_amount_b,
            ErrorCode::SlippageTooHigh
        );

        // Burn LP tokens
        let seeds = &[b"lp", &[lp.bump]];
        let signer = &[&seeds[..]];

        anchor_spl::token::burn(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                anchor_spl::token::Burn {
                    mint: ctx.accounts.lp_mint.to_account_info(),
                    from: ctx.accounts.user_lp_token.to_account_info(),
                    authority: ctx.accounts.user.to_account_info(),
                },
            ),
            lp_amount,
        )?;

        // Update reserves
        lp.reserve_a = lp.reserve_a.checked_sub(amount_a).ok_or(ErrorCode::MathError)?;
        lp.reserve_b = lp.reserve_b.checked_sub(amount_b).ok_or(ErrorCode::MathError)?;

        // Transfer tokens to user
        let cpi_accounts_a = Transfer {
            from: ctx.accounts.lp_token_a.to_account_info(),
            to: ctx.accounts.user_token_a.to_account_info(),
            authority: ctx.accounts.lp.to_account_info(),
        };
        let cpi_program = ctx.accounts.token_program.to_account_info();
        let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts_a, signer);
        token::transfer(cpi_ctx, amount_a)?;

        let cpi_accounts_b = Transfer {
            from: ctx.accounts.lp_token_b.to_account_info(),
            to: ctx.accounts.user_token_b.to_account_info(),
            authority: ctx.accounts.lp.to_account_info(),
        };
        let cpi_program = ctx.accounts.token_program.to_account_info();
        let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts_b, signer);
        token::transfer(cpi_ctx, amount_b)?;

        lp.total_liquidity = lp.total_liquidity
            .checked_sub(amount_a)
            .ok_or(ErrorCode::MathError)?
            .checked_sub(amount_b)
            .ok_or(ErrorCode::MathError)?;

        emit!(LiquidityRemovedEvent {
            provider: ctx.accounts.user.key(),
            amount_a,
            amount_b,
            lp_tokens: lp_amount,
        });

        Ok(())
    }

    pub fn sync_reserves(ctx: Context<SyncReserves>) -> Result<()> {
        let lp = &mut ctx.accounts.lp;
        lp.reserve_a = ctx.accounts.lp_token_a.amount;
        lp.reserve_b = ctx.accounts.lp_token_b.amount;
        Ok(())
    }

    fn sqrt_u64(n: u64) -> u64 {
        if n == 0 {
            return 0;
        }
        let mut x = n;
        let mut y = (n / 2) + 1;
        while y < x {
            x = y;
            y = (n / x + x) / 2;
        }
        x
    }
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(
        init,
        payer = admin,
        space = 8 + LP::LEN,
        seeds = [b"lp"],
        bump
    )]
    pub lp: Account<'info, LP>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct AddLiquidity<'info> {
    #[account(
        seeds = [b"lp"],
        bump = lp.bump,
        mut
    )]
    pub lp: Account<'info, LP>,
    #[account(mut)]
    pub user: Signer<'info>,
    #[account(mut)]
    pub user_token_a: Account<'info, TokenAccount>,
    #[account(mut)]
    pub user_token_b: Account<'info, TokenAccount>,
    #[account(mut)]
    pub lp_token_a: Account<'info, TokenAccount>,
    #[account(mut)]
    pub lp_token_b: Account<'info, TokenAccount>,
    #[account(mut)]
    pub lp_mint: Account<'info, Mint>,
    #[account(mut)]
    pub user_lp_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct RemoveLiquidity<'info> {
    #[account(
        seeds = [b"lp"],
        bump = lp.bump,
        mut
    )]
    pub lp: Account<'info, LP>,
    #[account(mut)]
    pub user: Signer<'info>,
    #[account(mut)]
    pub user_token_a: Account<'info, TokenAccount>,
    #[account(mut)]
    pub user_token_b: Account<'info, TokenAccount>,
    #[account(mut)]
    pub lp_token_a: Account<'info, TokenAccount>,
    #[account(mut)]
    pub lp_token_b: Account<'info, TokenAccount>,
    #[account(mut)]
    pub lp_mint: Account<'info, Mint>,
    #[account(mut)]
    pub user_lp_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct SyncReserves<'info> {
    #[account(
        seeds = [b"lp"],
        bump = lp.bump,
        mut
    )]
    pub lp: Account<'info, LP>,
    pub lp_token_a: Account<'info, TokenAccount>,
    pub lp_token_b: Account<'info, TokenAccount>,
}

#[account]
pub struct LP {
    pub token_a: Pubkey,
    pub token_b: Pubkey,
    pub reserve_a: u64,
    pub reserve_b: u64,
    pub total_lps: u64,
    pub total_liquidity: u64,
    pub bump: u8,
}

impl LP {
    pub const LEN: usize = 32 + 32 + 8 + 8 + 8 + 8 + 1;
}

#[event]
pub struct LiquidityAddedEvent {
    pub provider: Pubkey,
    pub amount_a: u64,
    pub amount_b: u64,
    pub lp_tokens: u64,
}

#[event]
pub struct LiquidityRemovedEvent {
    pub provider: Pubkey,
    pub amount_a: u64,
    pub amount_b: u64,
    pub lp_tokens: u64,
}

#[error_code]
pub enum ErrorCode {
    #[msg("Invalid amount")]
    InvalidAmount,
    #[msg("Slippage too high")]
    SlippageTooHigh,
    #[msg("Math error")]
    MathError,
}

